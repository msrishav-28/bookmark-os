import { z } from 'zod';
import { getSql } from './db';
import { bookmarkSchema, classificationSchema, listSchema, type Classification, type User } from './schema';
import { AppError } from './http';
import { generateEmbedding } from './llm';

export async function getBookmark(userId: string, id: string) {
  const sql = getSql();
  const rows = await sql`SELECT * FROM bookmark_details WHERE user_id=${userId} AND id=${id}`;
  if (!rows[0]) throw new AppError('NOT_FOUND', 'That bookmark was not found.', 404);
  return bookmarkSchema.parse(rows[0]);
}

export async function listBookmarks(user: User, input: z.input<typeof listSchema>) {
  const filters = listSchema.parse(input);
  const args: unknown[] = [user.id];
  const where = ['user_id=$1'];
  function add(expression: string, value: unknown) {
    args.push(value);
    where.push(expression.replaceAll('?', `$${args.length}`));
  }

  if (filters.category) add('category=?', filters.category);
  if (filters.view === 'active') where.push('NOT is_archived');
  if (filters.view === 'archive') where.push('is_archived');
  if (filters.view === 'review') {
    where.push("NOT is_archived AND (category IS NULL OR (category='unsorted' AND NOT manual_override) OR classification_state='failed' OR embedding_state='failed')");
  }
  if (filters.failedOnly) where.push("(classification_state='failed' OR embedding_state='failed')");
  if (filters.q) {
    add(
      "position(lower(?) in lower(text || ' ' || coalesce(quoted_text,'') || ' ' || coalesce(author_handle,'') || ' ' || coalesce(roles::text,'') || ' ' || coalesce(hackathons::text,'') || ' ' || coalesce(tools::text,'') || ' ' || coalesce(resources::text,'')))>0",
      filters.q,
    );
  }
  if (filters.status) add('status=?', filters.status);
  if (filters.mode) add("hackathons->>'mode'=?", filters.mode);
  if (filters.pricing) add("tools->>'pricing_model'=?", filters.pricing);
  if (filters.level) add("resources->>'skill_level'=?", filters.level);
  if (filters.type) add("resources->>'type'=?", filters.type);
  if (filters.eligibility) {
    args.push(String(user.graduation_year));
    const year = `$${args.length}`;
    const shortYear = String(user.graduation_year).slice(-2);
    args.push(shortYear);
    const shortParam = `$${args.length}`;
    const expression = [
      "CASE WHEN roles->>'eligibility' ~* '\\m(except|excluding|not|before|after|through|between|onwards)\\M|or\\s+later|[0-9]\\s*[-–/]\\s*[0-9]|(20[0-9]{2}|[''’][0-9]{2})\\s*\\+' THEN 'unknown'",
      "WHEN coalesce(roles->>'eligibility','') !~ '(\\m(20[0-9]{2}|2100)\\M|(^|[\\s(])[''’][0-9]{2}\\M)' THEN 'unknown'",
      `WHEN roles->>'eligibility' ~ ('(\\m' || ${year} || '\\M|(^|[\\s(])[''’]' || ${shortParam} || '\\M)') THEN 'matching'`,
      "ELSE 'non-matching' END",
    ].join(' ');
    add(`(${expression})=?`, filters.eligibility);
  }

  const sql = getSql();
  const whereSql = where.join(' AND ');
  const [rows, countRows] = await Promise.all([
    sql.query(
      `SELECT * FROM bookmark_details WHERE ${whereSql} ORDER BY imported_at::timestamptz DESC,id::bigint DESC LIMIT 31 OFFSET ${(filters.page - 1) * 30}`,
      args,
    ),
    sql.query(`SELECT count(*)::int AS total FROM bookmark_details WHERE ${whereSql}`, args),
  ]);

  return {
    items: rows.slice(0, 30).map(row => bookmarkSchema.parse(row)),
    hasMore: rows.length > 30,
    page: filters.page,
    total: Number(countRows[0]?.total ?? 0),
  };
}

export async function saveClassification(userId: string, id: string, version: number, result: Classification, manual: boolean) {
  const parsed = classificationSchema.parse(result);
  const category = manual || parsed.confidence >= 0.7 ? parsed.category : 'unsorted';
  const payload = JSON.stringify(parsed);
  const sql = getSql();
  // One CTE updates the bookmark, writes the selected subtype row, and deletes stale rows from other subtype tables.
  const rows = await sql.query(`WITH changed AS (
    UPDATE bookmarks SET category=$4,confidence_score=$5,manual_override=$6,classification_state='complete',classification_attempts=0,last_error=NULL,version=version+1,updated_at=NOW()
    WHERE user_id=$1 AND id=$2 AND version=$3 AND ($6 OR NOT manual_override) RETURNING id
  ), role_clear AS (
    DELETE FROM roles WHERE bookmark_id IN (SELECT id FROM changed) AND $4<>'roles'
  ), hackathon_clear AS (
    DELETE FROM hackathons WHERE bookmark_id IN (SELECT id FROM changed) AND $4<>'hackathons'
  ), tool_clear AS (
    DELETE FROM tools WHERE bookmark_id IN (SELECT id FROM changed) AND $4<>'tools'
  ), resource_clear AS (
    DELETE FROM resources WHERE bookmark_id IN (SELECT id FROM changed) AND $4<>'resources'
  ), role_write AS (
    INSERT INTO roles(bookmark_id,company,title,location,remote,stipend,eligibility,apply_link,deadline,poster_handle)
    SELECT id,$7::jsonb->'roles'->>'company',$7::jsonb->'roles'->>'title',$7::jsonb->'roles'->>'location',($7::jsonb->'roles'->>'remote')::boolean,$7::jsonb->'roles'->>'stipend',$7::jsonb->'roles'->>'eligibility',$7::jsonb->'roles'->>'apply_link',$7::jsonb->'roles'->>'deadline',$7::jsonb->'roles'->>'poster_handle' FROM changed WHERE $4='roles'
    ON CONFLICT(bookmark_id) DO UPDATE SET company=EXCLUDED.company,title=EXCLUDED.title,location=EXCLUDED.location,remote=EXCLUDED.remote,stipend=EXCLUDED.stipend,eligibility=EXCLUDED.eligibility,apply_link=EXCLUDED.apply_link,deadline=EXCLUDED.deadline,poster_handle=EXCLUDED.poster_handle
  ), hackathon_write AS (
    INSERT INTO hackathons(bookmark_id,event_name,mode,reg_deadline,event_dates,prize,team_size,link)
    SELECT id,$7::jsonb->'hackathons'->>'event_name',$7::jsonb->'hackathons'->>'mode',$7::jsonb->'hackathons'->>'reg_deadline',CASE WHEN jsonb_typeof($7::jsonb->'hackathons'->'event_dates')='array' THEN ARRAY(SELECT jsonb_array_elements_text($7::jsonb->'hackathons'->'event_dates')) END,$7::jsonb->'hackathons'->>'prize',($7::jsonb->'hackathons'->>'team_size')::int,$7::jsonb->'hackathons'->>'link' FROM changed WHERE $4='hackathons'
    ON CONFLICT(bookmark_id) DO UPDATE SET event_name=EXCLUDED.event_name,mode=EXCLUDED.mode,reg_deadline=EXCLUDED.reg_deadline,event_dates=EXCLUDED.event_dates,prize=EXCLUDED.prize,team_size=EXCLUDED.team_size,link=EXCLUDED.link
  ), tool_write AS (
    INSERT INTO tools(bookmark_id,name,pricing_model,url,one_line_desc)
    SELECT id,$7::jsonb->'tools'->>'name',$7::jsonb->'tools'->>'pricing_model',$7::jsonb->'tools'->>'url',$7::jsonb->'tools'->>'one_line_desc' FROM changed WHERE $4='tools'
    ON CONFLICT(bookmark_id) DO UPDATE SET name=EXCLUDED.name,pricing_model=EXCLUDED.pricing_model,url=EXCLUDED.url,one_line_desc=EXCLUDED.one_line_desc
  ), resource_write AS (
    INSERT INTO resources(bookmark_id,topic_tags,type,skill_level)
    SELECT id,CASE WHEN jsonb_typeof($7::jsonb->'resources'->'topic_tags')='array' THEN ARRAY(SELECT jsonb_array_elements_text($7::jsonb->'resources'->'topic_tags')) END,$7::jsonb->'resources'->>'type',$7::jsonb->'resources'->>'skill_level' FROM changed WHERE $4='resources'
    ON CONFLICT(bookmark_id) DO UPDATE SET topic_tags=EXCLUDED.topic_tags,type=EXCLUDED.type,skill_level=EXCLUDED.skill_level
  ) SELECT id::text FROM changed`, [userId, id, version, category, parsed.confidence, manual, payload]);
  if (!rows[0]) throw new AppError('CONFLICT', 'This bookmark changed in another request. Refresh and try again.', 409);
}

export async function searchBookmarks(user: User, query: string, semantic: boolean, includeArchived: boolean) {
  const sql = getSql();
  if (!semantic) {
    const rows = await sql`SELECT d.* FROM bookmark_details d JOIN bookmarks b ON b.id=d.id::bigint
      WHERE d.user_id=${user.id} AND (${includeArchived} OR NOT d.is_archived)
        AND (
          b.search_tsv @@ websearch_to_tsquery('simple', ${query})
          OR position(lower(${query}) in lower(d.text || ' ' || coalesce(d.quoted_text,'') || ' ' || coalesce(d.author_handle,'') || ' ' || coalesce(d.roles::text,'') || ' ' || coalesce(d.hackathons::text,'') || ' ' || coalesce(d.tools::text,'') || ' ' || coalesce(d.resources::text,''))) > 0
        )
      ORDER BY ts_rank(b.search_tsv, websearch_to_tsquery('simple', ${query})) DESC, d.imported_at::timestamptz DESC, d.id::bigint DESC
      LIMIT 30`;
    return rows.map(row => bookmarkSchema.parse(row));
  }
  const vector = await generateEmbedding(query);
  const rows = await sql`SELECT d.* FROM bookmark_details d JOIN embeddings e ON e.bookmark_id=d.id::bigint
    JOIN bookmarks b ON b.id=e.bookmark_id
    WHERE d.user_id=${user.id} AND (${includeArchived} OR NOT d.is_archived)
      AND b.content_hash=e.content_hash AND (e.vector <=> ${JSON.stringify(vector)}::vector) <= 0.72
    ORDER BY e.vector <=> ${JSON.stringify(vector)}::vector, d.id::bigint LIMIT 30`;
  return rows.map(row => bookmarkSchema.parse(row));
}

export async function overview(user: User) {
  const sql = getSql();
  const [counts, deadlines, recent, weekly] = await Promise.all([
    sql`SELECT
      count(*)::int AS total,
      count(*) FILTER (WHERE category IS NOT NULL AND category<>'unsorted' AND NOT is_archived)::int AS organized,
      count(*) FILTER (WHERE NOT is_archived AND (category IS NULL OR (category='unsorted' AND NOT manual_override) OR classification_state='failed' OR embedding_state='failed'))::int AS review,
      count(*) FILTER (WHERE NOT is_archived AND (classification_state='failed' OR embedding_state='failed'))::int AS failed,
      count(*) FILTER (WHERE is_archived)::int AS archived
      FROM bookmark_details WHERE user_id=${user.id}`,
    sql`SELECT * FROM bookmark_details WHERE user_id=${user.id} AND NOT is_archived AND status<>'closed' AND deadline IS NOT NULL
      AND CASE
        WHEN deadline ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN deadline::date >= (NOW() AT TIME ZONE ${user.timezone})::date AND deadline::date < (NOW() AT TIME ZONE ${user.timezone})::date + 7
        WHEN deadline ~ '^\\d{4}-\\d{2}-\\d{2}T' THEN deadline::timestamptz >= NOW() AND deadline::timestamptz < NOW() + INTERVAL '7 days'
        ELSE FALSE
      END
      ORDER BY CASE
        WHEN deadline ~ '^\\d{4}-\\d{2}-\\d{2}$' THEN ((deadline || 'T23:59:59')::timestamp AT TIME ZONE ${user.timezone})
        ELSE deadline::timestamptz
      END ASC, id::bigint ASC
      LIMIT 20`,
    sql`SELECT * FROM (SELECT d.*,row_number() OVER (PARTITION BY category ORDER BY imported_at::timestamptz DESC,id::bigint DESC) AS n FROM bookmark_details d WHERE user_id=${user.id} AND NOT is_archived) recent WHERE n<=3 ORDER BY imported_at::timestamptz DESC`,
    sql`SELECT coalesce(category,'unsorted') AS category,count(*)::int AS count FROM bookmarks WHERE user_id=${user.id} AND imported_at>=NOW()-INTERVAL '7 days' GROUP BY coalesce(category,'unsorted')`,
  ]);
  return {
    counts: z.object({ total: z.number(), organized: z.number(), review: z.number(), failed: z.number(), archived: z.number() }).parse(counts[0]),
    deadlines: deadlines.map(row => bookmarkSchema.parse(row)),
    recent: recent.map(row => bookmarkSchema.parse(row)),
    weekly: z.array(z.object({ category: z.string(), count: z.number() })).parse(weekly),
  };
}

export async function deleteBookmark(userId: string, id: string, version: number) {
  const sql = getSql();
  const rows = await sql`DELETE FROM bookmarks WHERE id=${id} AND user_id=${userId} AND version=${version} RETURNING id::text`;
  if (!rows[0]) throw new AppError('CONFLICT', 'This bookmark changed or was already removed. Refresh and try again.', 409);
}

export async function exportBookmarks(userId: string) {
  const sql = getSql();
  const rows = await sql`SELECT * FROM bookmark_details WHERE user_id=${userId} ORDER BY imported_at::timestamptz DESC, id::bigint DESC`;
  return rows.map(row => bookmarkSchema.parse(row));
}
