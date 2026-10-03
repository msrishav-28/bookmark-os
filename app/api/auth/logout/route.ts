import { cookies } from 'next/headers';
import { SESSION_COOKIE, requireUser } from '@/lib/auth';
import { assertOrigin, failure } from '@/lib/http';
import { getSql } from '@/lib/db';
import { hash } from '@/lib/security';
import { env } from '@/lib/env';
export async function POST(request: Request) {
  try {
    assertOrigin(request); await requireUser();
    const store = await cookies();
    const sql = getSql();
    await sql`DELETE FROM sessions WHERE token_hash=${hash(store.get(SESSION_COOKIE)?.value || '')}`;
    store.delete(SESSION_COOKIE);
    console.info(JSON.stringify({event:'session_ended'}));
    return Response.redirect(new URL('/',env().APP_URL),303);
  } catch (error) { return failure(error); }
}
