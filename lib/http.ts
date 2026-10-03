import { NextResponse } from 'next/server';
import { z } from 'zod';
import { env } from './env';
import { getSql } from './db';
export class AppError extends Error {
  constructor(public code: string, message: string, public status = 400, public retryAfter = 0) { super(message); }
}
export function assertOrigin(request: Request) {
  if (request.headers.get('origin') !== new URL(env().APP_URL).origin) throw new AppError('FORBIDDEN', 'This request did not come from BookmarkOS.', 403);
}
export async function body<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  if (!request.headers.get('content-type')?.includes('application/json')) throw new AppError('INVALID_INPUT', 'Send JSON.', 415);
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('INVALID_INPUT', 'The request body is missing.');
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 32768) { await reader.cancel(); throw new AppError('INVALID_INPUT', 'This request is too large.', 413); }
    chunks.push(value);
  }
  let value: unknown;
  try { value = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new AppError('INVALID_INPUT', 'The request is not valid JSON.'); }
  return schema.parse(value);
}
export function failure(error: unknown) {
  const requestId = crypto.randomUUID();
  if (error instanceof z.ZodError) return NextResponse.json({ error: 'Check the submitted fields.', code: 'INVALID_INPUT', requestId }, { status: 400 });
  const known = error instanceof AppError;
  // Only classification codes and a random request ID are logged, never upstream bodies or SQL parameters.
  const databaseCode = typeof error==='object' && error && 'code' in error && typeof error.code==='string' && /^[0-9A-Z]{5}$/.test(error.code) ? error.code : undefined;
  console.error(JSON.stringify({ event: 'request_failed', requestId, code: known ? error.code : 'INTERNAL', databaseCode, errorType: error instanceof Error ? error.name : 'Unknown' }));
  return NextResponse.json({ error: known ? error.message : 'The operation could not finish. Try again or check server configuration.', code: known ? error.code : 'INTERNAL', requestId }, { status: known ? error.status : 500, headers: known && error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : undefined });
}
export async function rateLimit(userId: string, kind: string, limit: number) {
  const sql = getSql();
  const rows = await sql`INSERT INTO request_limits(user_id,kind,window_start,count) VALUES (${userId},${kind},date_trunc('minute',NOW()),1)
    ON CONFLICT(user_id,kind,window_start) DO UPDATE SET count=request_limits.count+1 RETURNING count`;
  if (Number(rows[0].count) > limit) throw new AppError('RATE_LIMIT', 'Please wait a minute before trying again.', 429, 60);
}
