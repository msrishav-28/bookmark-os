import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from 'vitest';
import { database, sql, initializeDatabase, resetDatabase } from './support/database';
vi.mock('@/lib/db', () => ({ getSql: () => sql }));
import { saveImportPage, startJob, runBatch, latestJob, retryJob } from '@/lib/jobs';
import { getBookmark, listBookmarks, saveClassification, overview, searchBookmarks, deleteBookmark } from '@/lib/bookmarks';
import { encrypt } from '@/lib/security';
import { userSchema, type Classification } from '@/lib/schema';
import { eligibility } from '@/lib/utils';

const settings = {
  DATABASE_URL: 'postgresql://test:test@localhost/test',
  APP_URL: 'http://localhost:3000',
  X_CLIENT_ID: 'test',
  X_CLIENT_SECRET: 'test',
  X_CALLBACK_URL: 'http://localhost:3000/auth/callback',
  OWNER_X_USER_ID: '123',
  TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
  LLM_PROVIDER: 'openai',
  LLM_API_KEY: 'test',
  CRON_SECRET: 'b'.repeat(32),
};
for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);

const owner = userSchema.parse({ id: '1', x_user_id: '123', handle: 'owner', timezone: 'Asia/Kolkata', graduation_year: 2027, last_synced_at: null });
const role: Classification = {
  category: 'roles',
  confidence: 0.9,
  roles: {
    company: 'Example', title: 'Intern', location: 'Remote', remote: true,
    stipend: null, eligibility: '2027 graduates', apply_link: 'https://example.com/apply', deadline: '2099-01-01', poster_handle: null,
  },
  hackathons: null,
  tools: null,
  resources: null,
};
const tool: Classification = {
  category: 'tools',
  confidence: 0.95,
  roles: null,
  hackathons: null,
  tools: { name: 'VectorBench', pricing_model: 'open_source', url: 'https://example.com/tool', one_line_desc: 'Benchmarks pgvector queries.' },
  resources: null,
};

beforeAll(initializeDatabase);
afterAll(() => database.close());
beforeEach(async () => {
  vi.unstubAllGlobals();
  vi.stubEnv('LLM_PROVIDER', 'openai');
  vi.stubEnv('LLM_EMBEDDINGS_ENABLED', 'true');
  await resetDatabase();
  await sql`INSERT INTO users(x_user_id,handle,access_token,refresh_token,token_expires_at) VALUES
    ('123','owner',${encrypt('token')},${encrypt('refresh')},NOW()+INTERVAL '1 hour'),
    ('456','other',${encrypt('other-token')},${encrypt('other-refresh')},NOW()+INTERVAL '1 hour')`;
});

async function imported(text = 'A 2027 remote internship') {
  const job = await startJob('1', 'sync');
  if (!job) throw new Error('Job missing');
  await saveImportPage('1', job.id, { data: [{ id: '999', text, created_at: '2026-01-01T00:00:00Z' }], meta: { result_count: 1 } });
  return getBookmark('1', '1');
}

describe('atomic persistence, recategorization, and search', () => {
  it('counts unclassified imports together and excludes archived failures from active review', async () => {
    await imported();
    const job = await latestJob('1');
    if (!job) throw new Error('Job missing');
    await saveImportPage('1', job.id, { data: [{ id: '1000', text: 'Another bookmark' }, { id: '1001', text: 'Archived failure' }], meta: { result_count: 2 } });
    await saveClassification('1', '1', 0, { category: 'unsorted', confidence: 1, roles: null, hackathons: null, tools: null, resources: null }, true);
    await sql`UPDATE bookmarks SET archived_at=NOW(), classification_state='failed', last_error='Boom' WHERE id=3`;
    expect((await listBookmarks(owner, { view: 'review' })).items.map(item => item.id)).toEqual(['2']);
    expect((await listBookmarks(owner, { view: 'archive', failedOnly: true })).items.map(item => item.id)).toEqual(['3']);
    const summary = await overview(owner);
    expect(summary.counts.review).toBe(1);
    expect(summary.counts.archived).toBe(1);
    expect(summary.weekly).toEqual([{ category: 'unsorted', count: 3 }]);
  });

  it('installs the complete schema and isolates owner reads', async () => {
    await imported();
    await expect(getBookmark('2', '1')).rejects.toMatchObject({ status: 404 });
    expect((await listBookmarks({ ...owner, id: '2' }, {})).items).toHaveLength(0);
    expect((await getBookmark('1', '1')).is_archived).toBe(false);
  });

  it('reimports without duplicates or fabricated bookmark dates', async () => {
    const first = await imported();
    const job = await latestJob('1');
    if (!job) throw new Error('Job missing');
    await saveImportPage('1', job.id, { data: [{ id: '999', text: 'A 2027 remote internship', created_at: '2026-01-01T00:00:00Z' }], meta: { result_count: 1 } });
    const list = await listBookmarks(owner, {});
    expect(list.items).toHaveLength(1);
    expect(list.items[0].imported_at).toBe(first.imported_at);
    expect(new Date(first.imported_at).getTime()).toBeGreaterThan(new Date(first.published_at || '').getTime());
  });

  it('deletes stale subtype rows on recategorization so role status and hackathon deadlines never bleed', async () => {
    await imported();
    await saveClassification('1', '1', 0, {
      category: 'hackathons',
      confidence: 0.9,
      roles: null,
      hackathons: { event_name: 'Old Hack', mode: 'online', reg_deadline: '2000-01-01', event_dates: null, prize: null, team_size: 2, link: null },
      tools: null,
      resources: null,
    }, true);
    expect((await getBookmark('1', '1')).is_archived).toBe(true);

    await saveClassification('1', '1', 1, role, true);
    await sql`UPDATE roles SET status='applied' WHERE bookmark_id=1`;
    expect((await getBookmark('1', '1')).status).toBe('applied');

    await saveClassification('1', '1', 2, tool, true);
    const converted = await getBookmark('1', '1');
    expect(converted.category).toBe('tools');
    expect(converted.status).toBe('saved');
    expect(converted.is_archived).toBe(false);
    expect(await sql`SELECT count(*)::int AS count FROM roles WHERE bookmark_id=1`).toEqual([{ count: 0 }]);
    expect(await sql`SELECT count(*)::int AS count FROM hackathons WHERE bookmark_id=1`).toEqual([{ count: 0 }]);
  });

  it('rejects stale edits, preserves role status on re-edit, and deletes cleanly', async () => {
    await imported();
    await saveClassification('1', '1', 0, role, false);
    await sql`UPDATE roles SET status='applied' WHERE bookmark_id=1`;
    await saveClassification('1', '1', 1, role, true);
    expect((await getBookmark('1', '1')).status).toBe('applied');
    await expect(saveClassification('1', '1', 1, role, true)).rejects.toMatchObject({ status: 409 });
    await expect(saveClassification('2', '1', 2, role, true)).rejects.toMatchObject({ status: 409 });
    await expect(deleteBookmark('1', '1', 1)).rejects.toMatchObject({ status: 409 });
    await deleteBookmark('1', '1', 2);
    await expect(getBookmark('1', '1')).rejects.toMatchObject({ status: 404 });
  });

  it('preserves reviewed details when source text changes and requeues search indexing', async () => {
    await imported();
    await saveClassification('1', '1', 0, role, true);
    const job = await latestJob('1');
    if (!job) throw new Error('Job missing');
    await saveImportPage('1', job.id, { data: [{ id: '999', text: 'Updated post' }], meta: { result_count: 1 } });
    const b = await getBookmark('1', '1');
    expect(b.manual_override).toBe(true);
    expect(b.classification_state).toBe('complete');
    expect(b.roles?.title).toBe('Intern');
    expect(b.embedding_state).toBe('pending');
  });

  it('routes low confidence to unsorted without an orphan visible category', async () => {
    await imported();
    await saveClassification('1', '1', 0, { ...role, confidence: 0.3 }, false);
    const b = await getBookmark('1', '1');
    expect(b.category).toBe('unsorted');
    expect(b.roles).toBeNull();
    expect(b.classification_state).toBe('complete');
  });

  it('auto-archives expired saved roles and closed roles, while respecting applied and keep_active', async () => {
    await imported();
    await saveClassification('1', '1', 0, { ...role, roles: { ...role.roles!, deadline: '2000-01-01' } }, true);
    expect((await listBookmarks(owner, {})).items).toHaveLength(0);
    expect((await listBookmarks(owner, { view: 'archive' })).items).toHaveLength(1);
    await sql`UPDATE roles SET status='applied' WHERE bookmark_id=1`;
    expect((await getBookmark('1', '1')).is_archived).toBe(false);
    await sql`UPDATE roles SET status='closed', deadline=NULL WHERE bookmark_id=1`;
    expect((await getBookmark('1', '1')).is_archived).toBe(true);
    await sql`UPDATE bookmarks SET keep_active=TRUE WHERE id=1`;
    expect((await getBookmark('1', '1')).is_archived).toBe(false);
  });

  it('filters safely and agrees with the updated eligibility display rule', async () => {
    await imported();
    await saveClassification('1', '1', 0, role, true);
    expect((await listBookmarks(owner, { eligibility: 'matching' })).items).toHaveLength(1);
    expect((await listBookmarks(owner, { q: "' OR true --" })).items).toHaveLength(0);
    for (const value of ['except 2027', '2026–2028 grads', '2027+', '2026 graduates', '2027 graduates', "Batch of '27", 'Notable 2027 role']) {
      await sql`UPDATE roles SET eligibility=${value} WHERE bookmark_id=1`;
      expect((await listBookmarks(owner, { eligibility: eligibility(value, 2027) })).items).toHaveLength(1);
    }
    expect((await overview(owner)).counts.total).toBe(1);
  });

  it('sorts upcoming deadlines chronologically and filters unrelated semantic vectors', async () => {
    const dayLater = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
    const hourSooner = new Date(Date.now() + 3600000).toISOString();
    const job = await startJob('1', 'sync');
    if (!job) throw new Error('Job missing');
    await saveImportPage('1', job.id, {
      data: [{ id: '1', text: 'First deadline' }, { id: '2', text: 'Second deadline' }],
      meta: { result_count: 2 },
    });
    await saveClassification('1', '1', 0, { ...role, roles: { ...role.roles!, title: 'Later Day', deadline: dayLater } }, true);
    await saveClassification('1', '2', 0, { ...role, roles: { ...role.roles!, title: 'Soonest Instant', deadline: hourSooner } }, true);
    const summary = await overview(owner);
    expect(summary.deadlines.map(d => d.roles?.title)).toEqual(['Soonest Instant', 'Later Day']);

    const b1 = await getBookmark('1', '1');
    const b2 = await getBookmark('1', '2');
    const vecMatch = Array(1536).fill(0);
    vecMatch[0] = 1;
    const vecFar = Array(1536).fill(0);
    vecFar[1] = 1;
    await sql`INSERT INTO embeddings(bookmark_id,vector,content_hash,model) VALUES
      (1,${JSON.stringify(vecMatch)}::vector,${(await sql`SELECT content_hash FROM bookmarks WHERE id=1`)[0].content_hash},'test'),
      (2,${JSON.stringify(vecFar)}::vector,${(await sql`SELECT content_hash FROM bookmarks WHERE id=2`)[0].content_hash},'test')`;
    void b1; void b2;
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: [{ embedding: vecMatch }] })));
    const matches = await searchBookmarks(owner, 'matching role', true, false);
    expect(matches.map(m => m.id)).toEqual(['1']);
  });
});

describe('resumable jobs, X API contract, and pluggable Gemini AI', () => {
  it('keeps classification failures visible after successful search indexing', async () => {
    await imported();
    await sql`UPDATE bookmarks SET classification_state='failed',last_error='Review required' WHERE id=1`;
    await sql`UPDATE jobs SET phase='embed' WHERE user_id=1`;
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ data: [{ embedding: Array(1536).fill(0.1) }] })));
    await runBatch('1');
    const bookmark = await getBookmark('1', '1');
    expect(bookmark.embedding_state).toBe('complete');
    expect(bookmark.last_error).toBe('Review required');
    expect((await overview(owner)).counts.failed).toBe(1);
  });

  it('deduplicates concurrent start requests, rejects a second active worker, and allows starting after failure', async () => {
    const first = await startJob('1', 'sync');
    const second = await startJob('1', 'sync');
    expect(second?.id).toBe(first?.id);
    await sql`UPDATE jobs SET state='failed' WHERE id=${first!.id}`;
    const replacement = await startJob('1', 'classify');
    expect(replacement?.id).not.toBe(first?.id);
    await sql`UPDATE jobs SET state='failed' WHERE id=${replacement!.id}`;
    await retryJob('1');
    expect((await latestJob('1'))?.state).toBe('pending');
    expect((await sql`SELECT state FROM jobs WHERE id=${first!.id}`)[0].state).toBe('failed');
    await sql`UPDATE users SET lease_until=NOW()+INTERVAL '1 minute' WHERE id=1`;
    await expect(runBatch('1')).rejects.toMatchObject({ code: 'BUSY' });
  });

  it('sends tweet.fields (not post.fields), imports note_tweet & quoted posts, and skips partial X errors without stalling', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({
        data: [{
          id: '500',
          text: 'Short preview...',
          note_tweet: { text: 'Full note text for backend role https://t.co/abc', entities: { urls: [{ url: 'https://t.co/abc', expanded_url: 'https://example.com/job' }] } },
          author_id: '900',
          referenced_tweets: [{ type: 'quoted', id: '501' }],
        }],
        includes: {
          users: [{ id: '900', username: 'alice' }, { id: '901', username: 'bob' }],
          tweets: [{ id: '501', text: 'Quoted startup hiring details', author_id: '901' }],
        },
        errors: [{ detail: 'Could not find tweet 499' }],
        meta: { result_count: 1, next_token: 'page-2' },
      }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: '502', text: 'Older bookmark' }], meta: { result_count: 1 } }));
    vi.stubGlobal('fetch', fetcher);

    await startJob('1', 'sync', 'full');
    const firstBatch = await runBatch('1');
    expect(firstBatch?.skipped).toBe(1);
    expect(firstBatch?.imported).toBe(1);
    expect(firstBatch?.phase).toBe('sync');
    const firstUrl = new URL(String(fetcher.mock.calls[0][0]));
    expect(firstUrl.searchParams.get('tweet.fields')).toContain('note_tweet');
    expect(firstUrl.searchParams.has('post.fields')).toBe(false);

    await runBatch('1');
    const firstBookmark = await getBookmark('1', '1');
    expect(firstBookmark.text).toBe('Full note text for backend role https://example.com/job');
    expect(firstBookmark.quoted_author).toBe('bob');
    expect(firstBookmark.quoted_text).toBe('Quoted startup hiring details');
    const foundByQuote = await searchBookmarks(owner, 'Quoted startup', false, false);
    expect(foundByQuote.map(b => b.id)).toEqual(['1']);
  });

  it('stops incremental sync early once reaching already-imported bookmarks after initial sync', async () => {
    await sql`UPDATE users SET last_synced_at=NOW() WHERE id=1`;
    await imported('Known post');
    await sql`UPDATE jobs SET state='complete' WHERE id=1`;

    const fetcher = vi.fn().mockResolvedValueOnce(
      Response.json({ data: [{ id: '999', text: 'Known post', created_at: '2026-01-01T00:00:00Z' }], meta: { result_count: 1, next_token: 'should-stop' } }),
    );
    vi.stubGlobal('fetch', fetcher);

    await startJob('1', 'sync', 'incremental');
    const result = await runBatch('1');
    expect(result?.phase).toBe('classify');
    expect(result?.imported).toBe(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('protects manual category on empty-text media bookmark during embed phase', async () => {
    await imported('');
    await saveClassification('1', '1', 0, tool, true);
    await sql`UPDATE bookmarks SET embedding_state='pending' WHERE id=1`;
    await sql`UPDATE jobs SET phase='embed' WHERE user_id=1`;
    await runBatch('1');
    const b = await getBookmark('1', '1');
    expect(b.category).toBe('tools');
    expect(b.tools?.name).toBe('VectorBench');
    expect(b.embedding_state).toBe('skipped');
  });

  it('supports Google Gemini classification and 1536-dim embedding via x-goog-api-key header', async () => {
    vi.stubEnv('LLM_PROVIDER', 'gemini');
    await imported('Check out OpenSearch CLI at https://example.com/os');
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(tool) }] } }],
      }))
      .mockResolvedValueOnce(Response.json({
        embedding: { values: Array(1536).fill(0.05) },
      }));
    vi.stubGlobal('fetch', fetcher);

    await runBatch('1');
    await runBatch('1');
    const b = await getBookmark('1', '1');
    expect(b.category).toBe('tools');
    expect(b.embedding_state).toBe('complete');
    expect(String(fetcher.mock.calls[0][0])).toContain('generativelanguage.googleapis.com');
    expect(String(fetcher.mock.calls[0][0])).not.toContain('key=');
    const headers = (fetcher.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(headers['x-goog-api-key']).toBe('test');
  });

  it('completes an empty import through all phases', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ meta: { result_count: 0 } })));
    await startJob('1', 'sync');
    await runBatch('1');
    await runBatch('1');
    const result = await runBatch('1');
    expect(result?.state).toBe('complete');
    expect(result?.imported).toBe(0);
  });

  it('checkpoints pages and resumes without losing earlier records', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({ data: [{ id: '999', text: 'Saved post' }], meta: { result_count: 1, next_token: 'page-two' } }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: '1000', text: 'Another post' }], meta: { result_count: 1 } }));
    vi.stubGlobal('fetch', fetcher);
    await startJob('1', 'sync');
    await runBatch('1');
    expect((await latestJob('1'))?.phase).toBe('sync');
    await runBatch('1');
    expect(String(fetcher.mock.calls[1][0])).toContain('pagination_token=page-two');
    expect((await listBookmarks(owner, {})).items).toHaveLength(2);
  });

  it('records provider backoff without fake success and releases its lease', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 429, headers: { 'retry-after': '120' } })));
    await startJob('1', 'sync');
    const result = await runBatch('1');
    expect(result?.state).toBe('waiting');
    expect(result?.last_error).toContain('paused');
    const rows = await sql`SELECT lease_until FROM users WHERE id=1`;
    expect(rows[0].lease_until).toBeNull();
  });

  it('records invalid AI output and retries instead of stranding a category', async () => {
    await imported();
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{"category":"invented"}' } }] })));
    await runBatch('1');
    const b = await getBookmark('1', '1');
    expect(b.category).toBeNull();
    expect(b.classification_state).toBe('pending');
    expect(b.last_error).toContain('validate');
  });
});
