import { beforeAll, beforeEach, afterAll, it, expect, vi } from 'vitest';
import { database, sql, initializeDatabase, resetDatabase } from './support/database';
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => jar.set(name, value),
    delete: (name: string) => jar.delete(name),
  }),
}));
vi.mock('@/lib/db', () => ({ getSql: () => sql }));
import { hash, encrypt } from '@/lib/security';
import { currentUser } from '@/lib/auth';
import { POST as sync } from '@/app/api/sync/route';
import { POST as classify } from '@/app/api/classify/route';
import { POST as jobs, GET as getJobs } from '@/app/api/jobs/route';
import { POST as search } from '@/app/api/search/route';
import { PATCH as settings } from '@/app/api/settings/route';
import { PATCH as edit, DELETE as removeBookmark } from '@/app/api/bookmarks/[id]/route';
import { GET as exportLibrary } from '@/app/api/export/route';
import { POST as logout } from '@/app/api/auth/logout/route';
import { GET as callback } from '@/app/auth/callback/route';
import { GET as beginSignIn } from '@/app/api/auth/route';
import { GET as cron } from '@/app/api/cron/route';

const config = {
  DATABASE_URL: 'postgresql://test:test@localhost/test',
  APP_URL: 'http://localhost:3000',
  X_CLIENT_ID: 'test',
  X_CLIENT_SECRET: 'test',
  X_CALLBACK_URL: 'http://localhost:3000/auth/callback',
  OWNER_X_USER_ID: '123',
  TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
  LLM_API_KEY: 'test',
  CRON_SECRET: 'b'.repeat(32),
  BACKGROUND_ENABLED: 'false',
};
for (const [key, value] of Object.entries(config)) vi.stubEnv(key, value);

beforeAll(initializeDatabase);
afterAll(() => database.close());
beforeEach(async () => {
  vi.unstubAllGlobals();
  jar.clear();
  await resetDatabase();
  await sql`INSERT INTO users(x_user_id,handle,access_token,refresh_token,token_expires_at) VALUES
    ('123','owner',${encrypt('token')},${encrypt('refresh')},NOW()+INTERVAL '1 hour'),
    ('456','other',${encrypt('other-token')},${encrypt('other-refresh')},NOW()+INTERVAL '1 hour')`;
});

function request(payload: unknown = {}, origin = 'http://localhost:3000', method = 'POST') {
  return new Request('http://localhost:3000/api/test', {
    method,
    headers: { origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

async function signIn(id = '1') {
  const token = 's'.repeat(43);
  jar.set('bookmark_session', token);
  await sql`INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (${hash(token)},${id},NOW()+INTERVAL '1 hour')`;
}

it('bounds outstanding sign-in attempts, throttles per IP, and recovers after expired attempts', async () => {
  for (let i = 0; i < 6; i++) {
    expect((await beginSignIn(new Request('http://localhost:3000/api/auth', { headers: { 'x-forwarded-for': '203.0.113.5' } }))).status).toBe(303);
  }
  expect((await beginSignIn(new Request('http://localhost:3000/api/auth', { headers: { 'x-forwarded-for': '203.0.113.5' } }))).status).toBe(429);

  await sql`DELETE FROM oauth_states`;
  for (let attempt = 0; attempt < 20; attempt++) expect((await beginSignIn()).status).toBe(303);
  expect((await beginSignIn()).status).toBe(429);
  await sql`UPDATE oauth_states SET expires_at=NOW()-INTERVAL '1 minute'`;
  expect((await beginSignIn()).status).toBe(303);
  expect((await sql`SELECT count(*)::int AS count FROM oauth_states`)[0].count).toBe(1);
});

it('requires verified sessions on every private API', async () => {
  for (const handler of [sync, classify, jobs, search, settings, logout]) expect((await handler(request())).status).toBe(401);
  expect((await getJobs()).status).toBe(401);
  expect((await exportLibrary(new Request('http://localhost:3000/api/export'))).status).toBe(401);
  expect((await edit(request(), { params: Promise.resolve({ id: '1' }) })).status).toBe(401);
  expect((await removeBookmark(request({ version: 0 }, 'http://localhost:3000', 'DELETE'), { params: Promise.resolve({ id: '1' }) })).status).toBe(401);
  jar.set('bookmark_session', 'f'.repeat(43));
  expect((await sync(request())).status).toBe(401);
});

it('rejects a valid session belonging to a different X account and expired sessions', async () => {
  await signIn('2');
  expect(await currentUser()).toBeNull();
  await sql`UPDATE sessions SET user_id=1,expires_at=NOW()-INTERVAL '1 second'`;
  expect(await currentUser()).toBeNull();
});

it('rejects forged origins, unknown records and malformed input', async () => {
  await signIn();
  expect((await sync(request({}, 'https://evil.example'))).status).toBe(403);
  expect((await settings(request({ graduation_year: 2027, timezone: 'Not/Real' }))).status).toBe(400);
  expect((await edit(request({ action: 'archive', version: 0 }), { params: Promise.resolve({ id: '999' }) })).status).toBe(404);
  expect((await edit(request({ action: 'archive', version: 0 }), { params: Promise.resolve({ id: 'not-an-id' }) })).status).toBe(400);
});

it('supports full sync mode, permanent bookmark deletion, and safe JSON/CSV exports', async () => {
  await signIn();
  const fullJobRes = await sync(request({ mode: 'full' }));
  expect(fullJobRes.status).toBe(200);
  expect((await fullJobRes.json()).job.mode).toBe('full');

  await sql`INSERT INTO bookmarks(user_id,x_post_id,raw_json,author_handle,text,content_hash)
    VALUES (1,'777','{}','alice','=HYPERLINK("https://evil.example","Click")',${hash('alice:formula')})`;

  const jsonRes = await exportLibrary(new Request('http://localhost:3000/api/export?format=json'));
  expect(jsonRes.status).toBe(200);
  expect((await jsonRes.json()).count).toBe(1);

  const csvRes = await exportLibrary(new Request('http://localhost:3000/api/export?format=csv'));
  expect(csvRes.status).toBe(200);
  const csvText = await csvRes.text();
  expect(csvText).toContain("'=HYPERLINK");

  expect((await removeBookmark(request({ version: 99 }, 'http://localhost:3000', 'DELETE'), { params: Promise.resolve({ id: '1' }) })).status).toBe(409);
  expect((await removeBookmark(request({ version: 0 }, 'http://localhost:3000', 'DELETE'), { params: Promise.resolve({ id: '1' }) })).status).toBe(200);
  expect((await sql`SELECT count(*)::int AS count FROM bookmarks`)[0].count).toBe(0);
});

it('updates only the owner preferences and supports logout with Origin or Referer fallback', async () => {
  await signIn();
  expect((await settings(request({ graduation_year: 2028, timezone: 'UTC' }))).status).toBe(200);
  expect((await currentUser())?.graduation_year).toBe(2028);
  const other = await sql`SELECT graduation_year FROM users WHERE id=2`;
  expect(other[0].graduation_year).toBe(2027);

  expect((await logout(new Request('http://localhost:3000/api/auth/logout', { method: 'POST', headers: { referer: 'https://evil.example/page' } }))).status).toBe(403);
  expect((await logout(new Request('http://localhost:3000/api/auth/logout', { method: 'POST', headers: { referer: 'http://localhost:3000/dashboard' } }))).status).toBe(303);
  expect(await currentUser()).toBeNull();
  const rows = await sql`SELECT count(*)::int AS count FROM sessions`;
  expect(rows[0].count).toBe(0);
});

it('consumes OAuth state once, enforces required X scopes, and redirects successful sign-in', async () => {
  jar.set('x_oauth_state', 'reduced');
  await sql`INSERT INTO oauth_states VALUES (${hash('reduced')},${encrypt('verifier')},NOW()+INTERVAL '1 minute')`;
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ access_token: 'new', refresh_token: 'new-refresh', expires_in: 7200, token_type: 'bearer', scope: 'tweet.read users.read offline.access' })));
  expect((await callback(new Request('http://localhost:3000/auth/callback?code=code&state=reduced'))).status).toBe(403);

  jar.set('x_oauth_state', 'state');
  await sql`INSERT INTO oauth_states VALUES (${hash('state')},${encrypt('verifier')},NOW()+INTERVAL '1 minute')`;
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json({ access_token: 'new', refresh_token: 'new-refresh', expires_in: 7200, token_type: 'bearer', scope: 'tweet.read users.read bookmark.read offline.access' }))
    .mockResolvedValueOnce(Response.json({ data: { id: '123', username: 'owner' } }));
  vi.stubGlobal('fetch', fetcher);
  const result = await callback(new Request('http://localhost:3000/auth/callback?code=code&state=state'));
  expect(result.status).toBe(303);
  expect(result.headers.get('location')).toBe('http://localhost:3000/dashboard');
  expect(await currentUser()).not.toBeNull();
  jar.set('x_oauth_state', 'state');
  expect((await callback(new Request('http://localhost:3000/auth/callback?code=code&state=state'))).status).toBe(400);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('rejects another X identity before storing credentials or issuing a session', async () => {
  jar.set('x_oauth_state', 'state');
  await sql`INSERT INTO oauth_states VALUES (${hash('state')},${encrypt('verifier')},NOW()+INTERVAL '1 minute')`;
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(Response.json({ access_token: 'new', refresh_token: 'new-refresh', expires_in: 7200, token_type: 'bearer', scope: 'tweet.read users.read bookmark.read offline.access' }))
    .mockResolvedValueOnce(Response.json({ data: { id: '456', username: 'other' } })));
  expect((await callback(new Request('http://localhost:3000/auth/callback?code=code&state=state'))).status).toBe(403);
  expect(jar.has('bookmark_session')).toBe(false);
});

it('keeps scheduled work disabled and rejects an invalid scheduling secret', async () => {
  expect((await cron(new Request('http://localhost:3000/api/cron'))).status).toBe(401);
  const response = await cron(new Request('http://localhost:3000/api/cron', { headers: { authorization: `Bearer ${config.CRON_SECRET}` } }));
  expect(await response.json()).toEqual({ state: 'paused' });
});
