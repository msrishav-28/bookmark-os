import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { assertOrigin, body, failure, rateLimit } from '@/lib/http';
import { latestJob, retryJob, runBatch } from '@/lib/jobs';
import { getSql } from '@/lib/db';

export const maxDuration = 120;

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ job: await latestJob(user.id) });
  } catch (error) { return failure(error); }
}

export async function POST(request: Request) {
  try {
    assertOrigin(request);
    const user = await requireUser();
    await rateLimit(user.id, 'batch', 60);
    const input = await body(request, z.object({ action: z.enum(['continue', 'retry']) }).strict());
    if (input.action === 'retry') await retryJob(user.id);
    const job = await runBatch(user.id);
    if (job?.state === 'complete') {
      const sql = getSql();
      await sql`DELETE FROM ai_cache WHERE created_at<NOW()-INTERVAL '30 days'`;
    }
    return NextResponse.json({ job });
  } catch (error) { return failure(error); }
}
