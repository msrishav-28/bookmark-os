import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSql } from './db';
import { env, isConfigured } from './env';
import { hash, randomToken } from './security';
import { userSchema } from './schema';
import { AppError } from './http';

export const SESSION_COOKIE = 'bookmark_session';
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

export const currentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[\w-]{43}$/.test(token) || !isConfigured()) return null;
  const sql = getSql();
  const rows = await sql`SELECT u.id::text,u.x_user_id,u.handle,u.timezone,u.graduation_year,u.last_synced_at::text
    FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=${hash(token)} AND s.expires_at>NOW() AND u.x_user_id=${env().OWNER_X_USER_ID}`;
  return rows[0] ? userSchema.parse(rows[0]) : null;
});

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new AppError('UNAUTHORIZED', 'Sign in to continue.', 401);
  return user;
}

export async function pageUser() {
  const user = await currentUser();
  if (!user) redirect('/');
  return user;
}

export async function createSession(userId: string) {
  const token = randomToken();
  const sql = getSql();
  await sql`INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (${hash(token)},${userId},NOW()+INTERVAL '30 days')`;
  (await cookies()).set(SESSION_COOKIE, token, { ...cookieOptions, maxAge: 60 * 60 * 24 * 30 });
}
