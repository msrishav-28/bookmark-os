import { cookies } from 'next/headers';
import { exchangeCodeForTokens, getAuthenticatedUser, verifyGrantedScopes } from '@/lib/x-api';
import { createSession } from '@/lib/auth';
import { decrypt, encrypt, hash, secretEqual } from '@/lib/security';
import { env } from '@/lib/env';
import { getSql } from '@/lib/db';
import { AppError, failure } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const state = params.get('state');
    const code = params.get('code');
    const store = await cookies();
    const stored = store.get('x_oauth_state')?.value;
    store.delete('x_oauth_state');
    if (!state || !stored || !secretEqual(state, stored)) {
      throw new AppError('INVALID_STATE', 'This sign-in link expired. Start sign-in again.');
    }
    const sql = getSql();
    const states = await sql`DELETE FROM oauth_states WHERE state_hash=${hash(state)} AND expires_at>NOW() RETURNING verifier`;
    if (!states[0]) {
      throw new AppError('INVALID_STATE', 'This sign-in link has already been used or expired. Start again.');
    }
    if (params.has('error')) {
      return Response.redirect(new URL('/?connection=cancelled', env().APP_URL), 303);
    }
    if (!code || code.length > 2048) {
      throw new AppError('INVALID_CODE', 'X did not return a valid sign-in code.');
    }
    const tokens = await exchangeCodeForTokens(code, decrypt(String(states[0].verifier)));
    verifyGrantedScopes(tokens.scope);
    const identity = await getAuthenticatedUser(tokens.access_token);
    if (identity.id !== env().OWNER_X_USER_ID) {
      throw new AppError('FORBIDDEN', 'This BookmarkOS is private. Sign in with the configured owner account.', 403);
    }
    if (!tokens.refresh_token) {
      throw new AppError('MISSING_PERMISSION', 'Reconnect X with offline access enabled.', 403);
    }
    const rows = await sql`INSERT INTO users(x_user_id,handle,access_token,refresh_token,token_expires_at)
      VALUES (${identity.id},${identity.username},${encrypt(tokens.access_token)},${encrypt(tokens.refresh_token)},${new Date(Date.now() + tokens.expires_in * 1000).toISOString()})
      ON CONFLICT(x_user_id) DO UPDATE SET handle=EXCLUDED.handle,access_token=EXCLUDED.access_token,refresh_token=EXCLUDED.refresh_token,token_expires_at=EXCLUDED.token_expires_at,updated_at=NOW()
      RETURNING id::text`;
    await createSession(String(rows[0].id));
    console.info(JSON.stringify({ event: 'session_created' }));
    return Response.redirect(new URL('/dashboard', env().APP_URL), 303);
  } catch (error) { return failure(error); }
}
