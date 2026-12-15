import { NextResponse } from 'next/server';
import { env } from '@/lib/env';
import { secretEqual } from '@/lib/security';
import { getSql } from '@/lib/db';
import { failure, AppError } from '@/lib/http';
import { latestJob, runBatch, startJob } from '@/lib/jobs';

export const maxDuration = 300;

export async function GET(request: Request) {
  try {
    if (!secretEqual(request.headers.get('authorization') || '', `Bearer ${env().CRON_SECRET}`)) {
      throw new AppError('UNAUTHORIZED', 'Unauthorized.', 401);
    }
    if (env().BACKGROUND_ENABLED !== 'true') return NextResponse.json({ state: 'paused' });
    const sql = getSql();
    const users = await sql`SELECT id::text,last_synced_at::text FROM users WHERE x_user_id=${env().OWNER_X_USER_ID}`;
    if (!users[0]) return NextResponse.json({ state: 'not_connected' });
    const userId = String(users[0].id);
    const previous = await latestJob(userId);
    const syncedRecently = Boolean(
      previous && previous.state === 'complete' && users[0].last_synced_at &&
      Date.now() - new Date(String(users[0].last_synced_at)).getTime() < 20 * 60 * 60 * 1000,
    );

    if (syncedRecently) {
      const pendingWork = await sql`SELECT 1 FROM bookmarks WHERE user_id=${userId} AND (classification_state='pending' OR embedding_state='pending') AND retry_at<=NOW() LIMIT 1`;
      if (!pendingWork[0]) return NextResponse.json({ state: 'already_synced' });
      await startJob(userId, 'classify', 'incremental');
    } else {
      await startJob(userId, 'sync', 'incremental');
    }

    const end = Date.now() + 220000;
    let job = await latestJob(userId);
    do {
      job = await runBatch(userId);
      if (!job || ['complete', 'failed', 'waiting'].includes(job.state)) break;
    } while (Date.now() < end);

    await sql.transaction([
      sql`DELETE FROM sessions WHERE expires_at<NOW()`,
      sql`DELETE FROM oauth_states WHERE expires_at<NOW()`,
      sql`DELETE FROM request_limits WHERE window_start<NOW()-INTERVAL '1 day'`,
      sql`DELETE FROM ai_cache WHERE created_at<NOW()-INTERVAL '30 days'`,
    ]);
    return NextResponse.json({ job });
  } catch (error) { return failure(error); }
}
