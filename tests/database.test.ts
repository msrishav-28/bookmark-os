import { beforeAll,beforeEach,afterAll,describe,it,expect,vi } from 'vitest';
import { database,sql,initializeDatabase,resetDatabase } from './support/database';
vi.mock('@/lib/db',()=>({getSql:()=>sql}));
import { saveImportPage,startJob,runBatch,latestJob } from '@/lib/jobs';
import { getBookmark,listBookmarks,saveClassification,overview } from '@/lib/bookmarks';
import { encrypt } from '@/lib/security';
import { userSchema,type Classification } from '@/lib/schema';
import { eligibility } from '@/lib/utils';
const settings={DATABASE_URL:'postgresql://test:test@localhost/test',APP_URL:'http://localhost:3000',X_CLIENT_ID:'test',X_CLIENT_SECRET:'test',X_CALLBACK_URL:'http://localhost:3000/auth/callback',OWNER_X_USER_ID:'123',TOKEN_ENCRYPTION_KEY:'a'.repeat(64),LLM_API_KEY:'test',CRON_SECRET:'b'.repeat(32)};
for(const [key,value] of Object.entries(settings)) vi.stubEnv(key,value);
const owner=userSchema.parse({id:'1',x_user_id:'123',handle:'owner',timezone:'Asia/Kolkata',graduation_year:2027,last_synced_at:null});
const role:Classification={category:'roles',confidence:.9,roles:{company:'Example',title:'Intern',location:'Remote',remote:true,stipend:null,eligibility:'2027 graduates',apply_link:'https://example.com/apply',deadline:'2099-01-01',poster_handle:null},hackathons:null,tools:null,resources:null};
beforeAll(initializeDatabase);
afterAll(()=>database.close());
beforeEach(async()=>{
  vi.unstubAllGlobals();await resetDatabase();
  await sql`INSERT INTO users(x_user_id,handle,access_token,refresh_token,token_expires_at) VALUES ('123','owner',${encrypt('token')},${encrypt('refresh')},NOW()+INTERVAL '1 hour'),('456','other',${encrypt('other-token')},${encrypt('other-refresh')},NOW()+INTERVAL '1 hour')`;
});
async function imported(text='A 2027 remote internship') {
  const job=await startJob('1','sync');if(!job) throw new Error('Job missing');
  await saveImportPage('1',job.id,{data:[{id:'999',text,created_at:'2026-01-01T00:00:00Z'}],meta:{result_count:1}});
  return getBookmark('1','1');
}
describe('atomic persistence and ownership',()=>{
  it('counts unclassified imports together and removes reviewed unsorted items from review',async()=>{
    await imported();
    const job=await latestJob('1');if(!job) throw new Error('Job missing');
    await saveImportPage('1',job.id,{data:[{id:'1000',text:'Another bookmark'}],meta:{result_count:1}});
    await saveClassification('1','1',0,{category:'unsorted',confidence:1,roles:null,hackathons:null,tools:null,resources:null},true);
    expect((await listBookmarks(owner,{view:'review'})).items.map(item=>item.id)).toEqual(['2']);
    const summary=await overview(owner);
    expect(summary.counts.review).toBe(1);
    expect(summary.weekly).toEqual([{category:'unsorted',count:2}]);
  });
  it('installs the complete schema and isolates owner reads',async()=>{
    await imported();await expect(getBookmark('2','1')).rejects.toMatchObject({status:404});
    expect((await listBookmarks({...owner,id:'2'},{})).items).toHaveLength(0);
    expect((await getBookmark('1','1')).is_archived).toBe(false);
  });
  it('reimports without duplicates or fabricated bookmark dates',async()=>{
    const first=await imported();const job=await latestJob('1');if(!job) throw new Error('Job missing');
    await saveImportPage('1',job.id,{data:[{id:'999',text:'A 2027 remote internship',created_at:'2026-01-01T00:00:00Z'}],meta:{result_count:1}});
    const list=await listBookmarks(owner,{});expect(list.items).toHaveLength(1);expect(list.items[0].imported_at).toBe(first.imported_at);
    expect(new Date(first.imported_at).getTime()).toBeGreaterThan(new Date(first.published_at||'').getTime());
  });
  it('saves category details atomically, rejects stale edits, and preserves role status',async()=>{
    await imported();await saveClassification('1','1',0,role,false);
    expect((await getBookmark('1','1')).roles?.title).toBe('Intern');
    await sql`UPDATE roles SET status='applied' WHERE bookmark_id=1`;
    await saveClassification('1','1',1,role,true);
    expect((await getBookmark('1','1')).status).toBe('applied');
    await expect(saveClassification('1','1',1,role,true)).rejects.toMatchObject({status:409});
    await expect(saveClassification('2','1',2,role,true)).rejects.toMatchObject({status:409});
  });
  it('preserves reviewed details when source text changes and requeues search indexing',async()=>{
    await imported();await saveClassification('1','1',0,role,true);
    const job=await latestJob('1');if(!job) throw new Error('Job missing');
    await saveImportPage('1',job.id,{data:[{id:'999',text:'Updated post'}],meta:{result_count:1}});
    const b=await getBookmark('1','1');expect(b.manual_override).toBe(true);expect(b.classification_state).toBe('complete');expect(b.roles?.title).toBe('Intern');expect(b.embedding_state).toBe('pending');
  });
  it('routes low confidence to unsorted without an orphan visible category',async()=>{
    await imported();await saveClassification('1','1',0,{...role,confidence:.3},false);
    const b=await getBookmark('1','1');expect(b.category).toBe('unsorted');expect(b.roles).toBeNull();expect(b.classification_state).toBe('complete');
  });
  it('keeps active applications, preserves archived records, and supports a restore override',async()=>{
    await imported();await saveClassification('1','1',0,{...role,roles:{...role.roles!,deadline:'2000-01-01'}},true);
    expect((await listBookmarks(owner,{})).items).toHaveLength(0);expect((await listBookmarks(owner,{view:'archive'})).items).toHaveLength(1);
    await sql`UPDATE roles SET status='applied' WHERE bookmark_id=1`;expect((await getBookmark('1','1')).is_archived).toBe(false);
    await sql`UPDATE roles SET status='saved' WHERE bookmark_id=1`;await sql`UPDATE bookmarks SET keep_active=TRUE WHERE id=1`;expect((await getBookmark('1','1')).is_archived).toBe(false);
  });
  it('filters safely and agrees with the eligibility display rule',async()=>{
    await imported();await saveClassification('1','1',0,role,true);
    expect((await listBookmarks(owner,{eligibility:'matching'})).items).toHaveLength(1);
    expect((await listBookmarks(owner,{q:"' OR true --"})).items).toHaveLength(0);
    for(const value of ['except 2027','2026–2028 grads','2026 graduates','2027 graduates']) {
      await sql`UPDATE roles SET eligibility=${value} WHERE bookmark_id=1`;
      expect((await listBookmarks(owner,{eligibility:eligibility(value,2027)})).items).toHaveLength(1);
    }
    expect((await overview(owner)).counts.total).toBe(1);
  });
});
describe('resumable jobs',()=>{
  it('keeps classification failures visible after successful search indexing',async()=>{
    await imported();
    await sql`UPDATE bookmarks SET classification_state='failed',last_error='Review required' WHERE id=1`;
    await sql`UPDATE jobs SET phase='embed' WHERE user_id=1`;
    vi.stubGlobal('fetch',vi.fn(async()=>Response.json({data:[{embedding:Array(1536).fill(0.1)}]})));
    await runBatch('1');
    const bookmark=await getBookmark('1','1');
    expect(bookmark.embedding_state).toBe('complete');
    expect(bookmark.last_error).toBe('Review required');
    expect((await overview(owner)).counts.failed).toBe(1);
  });
  it('deduplicates concurrent start requests and rejects a second active worker',async()=>{
    const first=await startJob('1','sync');const second=await startJob('1','sync');expect(second?.id).toBe(first?.id);
    await sql`UPDATE users SET lease_until=NOW()+INTERVAL '1 minute' WHERE id=1`;
    await expect(runBatch('1')).rejects.toMatchObject({code:'BUSY'});
  });
  it('completes an empty import through all phases',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>Response.json({meta:{result_count:0}})));
    await startJob('1','sync');await runBatch('1');await runBatch('1');const result=await runBatch('1');
    expect(result?.state).toBe('complete');expect(result?.imported).toBe(0);
  });
  it('checkpoints pages and resumes without losing earlier records',async()=>{
    const fetcher=vi.fn().mockResolvedValueOnce(Response.json({data:[{id:'999',text:'Saved post'}],meta:{result_count:1,next_token:'page-two'}})).mockResolvedValueOnce(Response.json({data:[{id:'1000',text:'Another post'}],meta:{result_count:1}}));
    vi.stubGlobal('fetch',fetcher);await startJob('1','sync');await runBatch('1');
    expect((await latestJob('1'))?.phase).toBe('sync');await runBatch('1');
    expect(String(fetcher.mock.calls[1][0])).toContain('pagination_token=page-two');expect((await listBookmarks(owner,{})).items).toHaveLength(2);
  });
  it('records provider backoff without fake success and releases its lease',async()=>{
    vi.stubGlobal('fetch',vi.fn(async()=>new Response('',{status:429,headers:{'retry-after':'120'}})));
    await startJob('1','sync');const result=await runBatch('1');expect(result?.state).toBe('waiting');expect(result?.last_error).toContain('paused');
    const rows=await sql`SELECT lease_until FROM users WHERE id=1`;expect(rows[0].lease_until).toBeNull();
  });
  it('records invalid AI output and retries instead of stranding a category',async()=>{
    await imported();vi.stubGlobal('fetch',vi.fn(async()=>Response.json({choices:[{finish_reason:'stop',message:{content:'{"category":"invented"}'}}]})));
    await runBatch('1');const b=await getBookmark('1','1');expect(b.category).toBeNull();expect(b.classification_state).toBe('pending');expect(b.last_error).toContain('validate');
  });
});
