import { cookies } from 'next/headers';
import { generateXAuthUrl } from '@/lib/x-api';
import { getSql } from '@/lib/db';
import { encrypt, hash } from '@/lib/security';
import { cookieOptions } from '@/lib/auth';
import { AppError, failure } from '@/lib/http';
export async function GET() {
  try {
    const { url, codeVerifier, state } = generateXAuthUrl();
    const sql = getSql();
    const results = await sql.transaction([
      sql`SELECT pg_advisory_xact_lock(73102845)`,
      sql`DELETE FROM oauth_states WHERE expires_at<NOW()`,
      sql`DELETE FROM sessions WHERE expires_at<NOW()`,
      sql`DELETE FROM request_limits WHERE window_start<NOW()-INTERVAL '1 day'`,
      sql`INSERT INTO oauth_states(state_hash,verifier,expires_at)
        SELECT ${hash(state)},${encrypt(codeVerifier)},NOW()+INTERVAL '10 minutes'
        WHERE (SELECT count(*) FROM oauth_states)<20 RETURNING state_hash`,
    ]);
    if (!results[4][0]) throw new AppError('SIGN_IN_LIMIT', 'Too many sign-in attempts. Try again in ten minutes.', 429, 600);
    (await cookies()).set('x_oauth_state', state, { ...cookieOptions, maxAge: 600 });
    return Response.redirect(url, 303);
  } catch (error) { return failure(error); }
}
