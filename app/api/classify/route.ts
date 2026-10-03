import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { assertOrigin, failure, rateLimit } from '@/lib/http';
import { startJob } from '@/lib/jobs';
export async function POST(request: Request) {
  try { assertOrigin(request); const user=await requireUser(); await rateLimit(user.id,'start',5); return NextResponse.json({job:await startJob(user.id,'classify')}); }
  catch(error) { return failure(error); }
}
