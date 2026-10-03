import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { getSql } from './db';
import { decrypt, encrypt, hash } from './security';
import { fetchUserBookmarks, refreshAccessToken, type XBookmarkPage } from './x-api';
import { classifyBookmark, generateEmbedding, EMBEDDING_MODEL } from './llm';
import { saveClassification } from './bookmarks';
import { jobSchema, type Job } from './schema';
import { AppError } from './http';

export async function latestJob(userId: string): Promise<Job|null> {
  const sql=getSql();
  const rows=await sql`SELECT id::text,phase,state,imported,processed,last_error,updated_at::text,next_attempt_at::text FROM jobs WHERE user_id=${userId} ORDER BY id DESC LIMIT 1`;
  return rows[0]?jobSchema.parse(rows[0]):null;
}
export async function startJob(userId: string, kind: 'sync'|'classify') {
  const sql=getSql();
  await sql`INSERT INTO jobs(user_id,phase) VALUES (${userId},${kind}) ON CONFLICT(user_id) WHERE state<>'complete' DO NOTHING`;
  return latestJob(userId);
}
async function accessToken(userId: string, force=false) {
  const sql=getSql();
  const rows=await sql`SELECT x_user_id,access_token,refresh_token,token_expires_at::text FROM users WHERE id=${userId}`;
  const user=z.object({x_user_id:z.string(),access_token:z.string(),refresh_token:z.string(),token_expires_at:z.string()}).parse(rows[0]);
  if (!force && new Date(user.token_expires_at).getTime()>Date.now()+300000) return {token:decrypt(user.access_token),xId:user.x_user_id};
  const tokens=await refreshAccessToken(decrypt(user.refresh_token));
  const updated=await sql`UPDATE users SET access_token=${encrypt(tokens.access_token)},refresh_token=${encrypt(tokens.refresh_token||decrypt(user.refresh_token))},token_expires_at=${new Date(Date.now()+tokens.expires_in*1000).toISOString()},updated_at=NOW()
    WHERE id=${userId} AND refresh_token=${user.refresh_token} RETURNING id`;
  if (!updated[0]) throw new AppError('CONNECTION_CHANGED','Your connection changed. Retry using the new connection.',409);
  return {token:tokens.access_token,xId:user.x_user_id};
}
export async function saveImportPage(userId:string,jobId:string,page:XBookmarkPage) {
  const sql=getSql();
  const writes=page.data.map(post=>{
    let text=post.text;
    for (const url of post.entities?.urls||[]) if (url.expanded_url) text=text.replaceAll(url.url,url.expanded_url);
    const author=page.includes?.users?.find(u=>u.id===post.author_id)?.username??null;
    const media=(post.attachments?.media_keys||[]).flatMap(key=>{
      const item=page.includes?.media?.find(m=>m.media_key===key);
      return item?.url?[item.url]:item?.preview_image_url?[item.preview_image_url]:[];
    });
    const contentHash=hash(`${author}:${text}`);
    return sql`INSERT INTO bookmarks(user_id,x_post_id,raw_json,author_handle,text,media_urls,published_at,content_hash)
      VALUES (${userId},${post.id},${JSON.stringify(post)},${author},${text},${media},${post.created_at??null},${contentHash})
      ON CONFLICT(user_id,x_post_id) DO UPDATE SET raw_json=EXCLUDED.raw_json,author_handle=EXCLUDED.author_handle,text=EXCLUDED.text,media_urls=EXCLUDED.media_urls,published_at=EXCLUDED.published_at,
        classification_state=CASE WHEN bookmarks.content_hash<>EXCLUDED.content_hash AND NOT bookmarks.manual_override THEN 'pending' ELSE bookmarks.classification_state END,
        classification_attempts=CASE WHEN bookmarks.content_hash<>EXCLUDED.content_hash THEN 0 ELSE bookmarks.classification_attempts END,
        embedding_state=CASE WHEN bookmarks.content_hash<>EXCLUDED.content_hash THEN 'pending' ELSE bookmarks.embedding_state END,
        embedding_attempts=CASE WHEN bookmarks.content_hash<>EXCLUDED.content_hash THEN 0 ELSE bookmarks.embedding_attempts END,
        retry_at=CASE WHEN bookmarks.content_hash<>EXCLUDED.content_hash THEN NOW() ELSE bookmarks.retry_at END,
        version=bookmarks.version+CASE WHEN bookmarks.content_hash<>EXCLUDED.content_hash THEN 1 ELSE 0 END,
        content_hash=EXCLUDED.content_hash,updated_at=NOW()`;
  });
  writes.push(sql`UPDATE jobs SET cursor=${page.meta.next_token??null},phase=${page.meta.next_token?'sync':'classify'},imported=imported+${page.data.length},failures=0,last_error=NULL,updated_at=NOW() WHERE id=${jobId} AND user_id=${userId}`);
  if (!page.meta.next_token) writes.push(sql`UPDATE users SET last_synced_at=NOW() WHERE id=${userId}`);
  await sql.transaction(writes);
}
const workSchema=z.object({id:z.string(),text:z.string(),author_handle:z.string().nullable(),content_hash:z.string(),version:z.number()});
async function processItem(userId:string,phase:'classify'|'embed') {
  const sql=getSql();
  const column=phase==='classify'?'classification':'embedding';
  const rows=await sql(`SELECT id::text,text,author_handle,content_hash,version FROM bookmarks WHERE user_id=$1 AND ${column}_state='pending' AND retry_at<=NOW() ${phase==='classify'?'AND NOT manual_override':''} ORDER BY imported_at,id LIMIT 1`,[userId]);
  if (!rows[0]) {
    const pending=await sql(`SELECT min(retry_at)::text AS next FROM bookmarks WHERE user_id=$1 AND ${column}_state='pending'`,[userId]);
    return {didWork:false,next:pending[0]?.next?String(pending[0].next):null};
  }
  const item=workSchema.parse(rows[0]);
  try {
    if (!item.text.trim()) {
      await sql`UPDATE bookmarks SET category='unsorted',classification_state='complete',embedding_state='skipped',last_error=NULL WHERE id=${item.id} AND user_id=${userId} AND version=${item.version}`;
    } else if (phase==='classify') {
      await saveClassification(userId,item.id,item.version,await classifyBookmark(item.text,item.author_handle),false);
    } else {
      const vector=await generateEmbedding(item.text);
      await sql`WITH current AS (UPDATE bookmarks SET embedding_state='complete',embedding_attempts=0,last_error=CASE WHEN classification_state='failed' THEN last_error ELSE NULL END WHERE id=${item.id} AND user_id=${userId} AND content_hash=${item.content_hash} RETURNING id)
        INSERT INTO embeddings(bookmark_id,vector,content_hash,model) SELECT id,${JSON.stringify(vector)}::vector,${item.content_hash},${EMBEDDING_MODEL} FROM current
        ON CONFLICT(bookmark_id) DO UPDATE SET vector=EXCLUDED.vector,content_hash=EXCLUDED.content_hash,model=EXCLUDED.model`;
    }
  } catch(error) {
    if (error instanceof AppError && error.code==='CONFLICT') return {didWork:true,next:null};
    const code=error instanceof AppError?error.code:'INVALID_RESULT';
    const message=error instanceof AppError?error.message:'Automatic processing could not validate this item. Review it or retry.';
    const delay=error instanceof AppError?Math.max(error.retryAfter,60):60;
    await sql(`UPDATE bookmarks SET ${column}_attempts=${column}_attempts+1,${column}_state=CASE WHEN ${column}_attempts>=2 THEN 'failed' ELSE 'pending' END,retry_at=NOW()+($4*INTERVAL '1 second'),last_error=$3 WHERE id=$1 AND user_id=$2 AND version=$5`,[item.id,userId,message,delay,item.version]);
    console.error(JSON.stringify({event:'processing_failed',bookmarkId:item.id,code}));
    if (error instanceof AppError && ['AI_LIMIT','AI_UNAUTHORIZED','AI_FORBIDDEN'].includes(error.code)) throw error;
  }
  return {didWork:true,next:null};
}
export async function runBatch(userId:string) {
  const sql=getSql();
  const lease=randomUUID();
  const lock=await sql`UPDATE users SET processing_lease=${lease},lease_until=NOW()+INTERVAL '180 seconds' WHERE id=${userId} AND (lease_until IS NULL OR lease_until<NOW()) RETURNING id`;
  if (!lock[0]) throw new AppError('BUSY','Processing is already running. Please wait.',409,5);
  try {
    const rows=await sql`SELECT id::text,phase,state,cursor,next_attempt_at::text FROM jobs WHERE user_id=${userId} AND state<>'complete' LIMIT 1`;
    if (!rows[0]) return latestJob(userId);
    const job=z.object({id:z.string(),phase:z.enum(['sync','classify','embed','complete']),state:z.string(),cursor:z.string().nullable(),next_attempt_at:z.string()}).parse(rows[0]);
    if (job.state==='failed') return latestJob(userId);
    if (new Date(job.next_attempt_at).getTime()>Date.now()) return latestJob(userId);
    await sql`UPDATE jobs SET state='running',updated_at=NOW() WHERE id=${job.id}`;
    try {
      if (job.phase==='sync') {
        let auth=await accessToken(userId);
        let page;
        try { page=await fetchUserBookmarks(auth.token,auth.xId,job.cursor??undefined); }
        catch(error) {
          if (!(error instanceof AppError) || error.code!=='X_UNAUTHORIZED') throw error;
          auth=await accessToken(userId,true);
          page=await fetchUserBookmarks(auth.token,auth.xId,job.cursor??undefined);
        }
        if (page.meta.next_token && page.meta.next_token===job.cursor) throw new AppError('X_CURSOR','X repeated a page position. Reconnect and retry.',502);
        await saveImportPage(userId,job.id,page);
      } else if (job.phase==='classify'||job.phase==='embed') {
        const result=await processItem(userId,job.phase);
        if (result.didWork) await sql`UPDATE jobs SET processed=processed+1,failures=0,last_error=NULL WHERE id=${job.id}`;
        else if (result.next) {
          await sql`UPDATE jobs SET state='waiting',next_attempt_at=${result.next},updated_at=NOW() WHERE id=${job.id}`;
        } else {
          await sql`UPDATE jobs SET phase=${job.phase==='classify'?'embed':'complete'},state=${job.phase==='classify'?'pending':'complete'},updated_at=NOW() WHERE id=${job.id}`;
        }
      }
      await sql`UPDATE jobs SET state='pending',updated_at=NOW() WHERE id=${job.id} AND state='running'`;
    } catch(error) {
      const known=error instanceof AppError;
      const permanent=known && [401,403].includes(error.status);
      await sql`UPDATE jobs SET failures=failures+1,state=CASE WHEN ${permanent} OR failures>=2 THEN 'failed' ELSE 'waiting' END,
        next_attempt_at=NOW()+(${known?Math.max(60,error.retryAfter):60}*INTERVAL '1 second'),last_error=${known?error.message:'Processing stopped unexpectedly. Retry after checking the service configuration.'},updated_at=NOW() WHERE id=${job.id}`;
      console.error(JSON.stringify({event:'job_failed',jobId:job.id,code:known?error.code:'INTERNAL'}));
    }
    return latestJob(userId);
  } finally {
    await sql`UPDATE users SET processing_lease=NULL,lease_until=NULL WHERE id=${userId} AND processing_lease=${lease}`;
  }
}
export async function retryJob(userId:string) {
  const sql=getSql();
  await sql`UPDATE jobs SET state='pending',failures=0,last_error=NULL,next_attempt_at=NOW() WHERE user_id=${userId} AND state='failed'`;
}
