import { z } from 'zod';
import { env } from './env';
import { hash, randomToken } from './security';
import { AppError } from './http';
export const X_AUTH_URL = 'https://x.com/i/oauth2/authorize';
export const X_TOKEN_URL = 'https://api.x.com/2/oauth2/token';
export const X_API_BASE = 'https://api.x.com/2';
const tokensSchema = z.object({ access_token: z.string().min(1), refresh_token: z.string().min(1).optional(), expires_in: z.number().positive(), token_type: z.string(), scope: z.string() });
export type XTokens = z.infer<typeof tokensSchema>;
const postSchema = z.object({ id: z.string().regex(/^\d+$/), text: z.string().max(100000).default(''), author_id: z.string().optional(), created_at: z.iso.datetime().optional(), entities: z.object({ urls: z.array(z.object({ url: z.string(), expanded_url: z.string().optional() })).optional() }).optional(), attachments: z.object({ media_keys: z.array(z.string()).optional() }).optional() }).passthrough();
export const bookmarksResponseSchema = z.object({
  data: z.array(postSchema).default([]), meta: z.object({ next_token: z.string().optional(), result_count: z.number().int().nonnegative() }),
  includes: z.object({ users: z.array(z.object({ id: z.string(), username: z.string() })).optional(), media: z.array(z.object({ media_key: z.string(), url: z.string().optional(), preview_image_url: z.string().optional() })).optional() }).optional(),
  errors: z.array(z.unknown()).optional(),
});
export type XBookmarkPage = z.infer<typeof bookmarksResponseSchema>;
export async function providerJson(url: string, init: RequestInit, provider: 'X' | 'AI') {
  let response: Response;
  try { response = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(25000) }); }
  catch { throw new AppError(`${provider}_NETWORK`, `${provider} did not respond. Progress is saved; try again shortly.`, 503, 60); }
  if (!response.ok) {
    const retry = Math.min(86400, Math.max(60, Number(response.headers.get('retry-after')) || Number(response.headers.get('x-rate-limit-reset')) - Math.floor(Date.now()/1000) || 60));
    if (response.status === 429) throw new AppError(`${provider}_LIMIT`, `${provider} has paused requests. Progress is saved.`, 429, retry);
    if (response.status === 401) throw new AppError(`${provider}_UNAUTHORIZED`, provider === 'X' ? 'Reconnect your X account to continue.' : 'Check the AI service credentials.', 401);
    if (response.status === 403) throw new AppError(`${provider}_FORBIDDEN`, `Check your ${provider} account permissions and service access.`, 403);
    throw new AppError(`${provider}_ERROR`, `${provider} could not complete this request.`, 502, 60);
  }
  try { return await response.json() as unknown; } catch { throw new AppError(`${provider}_INVALID_RESPONSE`, `${provider} returned an unreadable response.`, 502, 60); }
}
export function generateXAuthUrl() {
  const codeVerifier = randomToken();
  const state = randomToken();
  const params = new URLSearchParams({ response_type: 'code', client_id: env().X_CLIENT_ID, redirect_uri: env().X_CALLBACK_URL, scope: 'tweet.read users.read bookmark.read offline.access', state, code_challenge: Buffer.from(hash(codeVerifier), 'hex').toString('base64url'), code_challenge_method: 'S256' });
  return { url: `${X_AUTH_URL}?${params}`, codeVerifier, state };
}
async function tokenRequest(params: URLSearchParams) {
  return tokensSchema.parse(await providerJson(X_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${Buffer.from(`${env().X_CLIENT_ID}:${env().X_CLIENT_SECRET}`).toString('base64')}` }, body: params.toString() }, 'X'));
}
export function exchangeCodeForTokens(code: string, verifier: string) {
  return tokenRequest(new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: env().X_CALLBACK_URL }));
}
export function refreshAccessToken(refreshToken: string) {
  return tokenRequest(new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }));
}
export async function getAuthenticatedUser(accessToken: string) {
  return z.object({ data: z.object({ id: z.string().regex(/^\d+$/), username: z.string().min(1) }) }).parse(await providerJson(`${X_API_BASE}/users/me`, { headers: { Authorization: `Bearer ${accessToken}` } }, 'X')).data;
}
export async function fetchUserBookmarks(accessToken: string, userId: string, cursor?: string) {
  if (!/^\d+$/.test(userId)) throw new AppError('INVALID_ACCOUNT', 'Reconnect your X account.');
  const params = new URLSearchParams({ max_results: '100', 'post.fields': 'created_at,author_id,entities,attachments', 'user.fields': 'username', expansions: 'author_id,attachments.media_keys', 'media.fields': 'url,preview_image_url,type' });
  if (cursor) params.set('pagination_token', cursor);
  const page = bookmarksResponseSchema.parse(await providerJson(`${X_API_BASE}/users/${userId}/bookmarks?${params}`, { headers: { Authorization: `Bearer ${accessToken}` } }, 'X'));
  if (page.errors?.length) throw new AppError('X_PARTIAL_RESPONSE', 'X returned incomplete bookmark data. Retry this page later.', 502, 60);
  return page;
}
