import { cookies } from 'next/headers';
import { generateXAuthUrl } from '@/lib/x-api';
import { getSql } from '@/lib/db';
import { encrypt, hash } from '@/lib/security';
import { cookieOptions } from '@/lib/auth';
import { AppError, failure } from '@/lib/http';

const RECENT_IP_STARTS = new Map<string, number[]>();

function checkClientStartThrottle(request?: Request) {
  if (!request) return;
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip')?.trim();
  if (!forwarded) return;
  const now = Date.now();
  const recent = (RECENT_IP_STARTS.get(forwarded) || []).filter(ts => now - ts < 60_000);
  if (recent.length >= 6) {
    throw new AppError('SIGN_IN_LIMIT', 'Too many sign-in attempts from this connection. Try again in a minute.', 429, 60);
  }
  recent.push(now);
  RECENT_IP_STARTS.set(forwarded, recent);
  if (RECENT_IP_STARTS.size > 500) {
    for (const [key, timestamps] of RECENT_IP_STARTS) {
      if (!timestamps.some(ts => now - ts < 60_000)) RECENT_IP_STARTS.delete(key);
    }
  }
}

export async function GET(request?: Request) {
  try {
    checkClientStartThrottle(request);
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
