import { cookies } from 'next/headers';
import { SESSION_COOKIE, requireUser } from '@/lib/auth';
import { AppError, failure } from '@/lib/http';
import { getSql } from '@/lib/db';
import { hash } from '@/lib/security';
import { env } from '@/lib/env';

function assertLogoutOrigin(request: Request) {
  const expected = new URL(env().APP_URL).origin;
  const origin = request.headers.get('origin');
  if (origin) {
    if (origin !== expected) throw new AppError('FORBIDDEN', 'This request did not come from BookmarkOS.', 403);
    return;
  }
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      if (new URL(referer).origin === expected) return;
    } catch { /* fall through */ }
    throw new AppError('FORBIDDEN', 'This request did not come from BookmarkOS.', 403);
  }
  if (request.headers.get('sec-fetch-site') === 'same-origin') return;
  throw new AppError('FORBIDDEN', 'This request did not come from BookmarkOS.', 403);
}

export async function POST(request: Request) {
  try {
    assertLogoutOrigin(request);
    await requireUser();
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value || '';
    const sql = getSql();
    if (token) await sql`DELETE FROM sessions WHERE token_hash=${hash(token)}`;
    store.delete(SESSION_COOKIE);
    console.info(JSON.stringify({ event: 'session_ended' }));
    return Response.redirect(new URL('/', env().APP_URL), 303);
  } catch (error) { return failure(error); }
}
