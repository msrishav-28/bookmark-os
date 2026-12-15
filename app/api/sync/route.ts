import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { assertOrigin, failure, rateLimit, AppError } from '@/lib/http';
import { startJob } from '@/lib/jobs';
import { syncStartSchema } from '@/lib/schema';

async function readSyncMode(request: Request): Promise<'incremental' | 'full'> {
  const reader = request.body?.getReader();
  if (!reader) return 'incremental';
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 32768) {
      await reader.cancel();
      throw new AppError('INVALID_INPUT', 'This request is too large.', 413);
    }
    chunks.push(value);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) return 'incremental';
  if (!request.headers.get('content-type')?.includes('application/json')) {
    throw new AppError('INVALID_INPUT', 'Send JSON.', 415);
  }
  let parsedJson: unknown;
  try { parsedJson = JSON.parse(raw); } catch { throw new AppError('INVALID_INPUT', 'The request is not valid JSON.'); }
  return syncStartSchema.parse(parsedJson).mode;
}

export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser();
    await rateLimit(user.id, 'start', 5);
    const mode = await readSyncMode(request);
    return NextResponse.json({ job: await startJob(user.id, 'sync', mode) });
  } catch (error) { return failure(error); }
}
