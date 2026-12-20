'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { jobSchema, type Job } from '@/lib/schema';

const PHASES = ['sync', 'classify', 'embed', 'complete'] as const;

export function JobControls({ initialJob, timezone }: { initialJob: Job | null; timezone: string }) {
  const [job, setJob] = useState(initialJob);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const stop = useRef(false);
  const router = useRouter();

  // This prop is the server-fetched job snapshot and must replace local progress after refresh.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setJob(initialJob); }, [initialJob]);
  useEffect(() => { stop.current = false; return () => { stop.current = true; }; }, []);
  useEffect(() => {
    if (job?.state !== 'waiting') return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [job?.state, job?.next_attempt_at]);

  async function request(url: string, payload?: object) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}) });
    const data: unknown = await response.json();
    if (!response.ok) throw new Error(typeof data === 'object' && data && 'error' in data ? String(data.error) : 'Processing could not start.');
    if (typeof data !== 'object' || !data || !('job' in data)) throw new Error('Could not read processing progress. Refresh to check it.');
    return data.job === null ? null : jobSchema.parse(data.job);
  }

  async function run(kind: 'sync' | 'full' | 'classify' | 'continue' | 'retry') {
    setRunning(true);
    setError('');
    stop.current = false;
    try {
      let next = kind === 'sync' || kind === 'full'
        ? await request('/api/sync', { mode: kind === 'full' ? 'full' : 'incremental' })
        : kind === 'classify'
          ? await request('/api/classify')
          : await request('/api/jobs', { action: kind });
      setJob(next);
      while (next && !['complete', 'failed', 'waiting'].includes(next.state) && !stop.current) {
        next = await request('/api/jobs', { action: 'continue' });
        setJob(next);
        await new Promise(resolve => setTimeout(resolve, 1100));
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Processing interrupted. Progress is saved.');
    } finally {
      setRunning(false);
    }
  }

  const active = job && job.state !== 'complete';
  const remaining = job?.state === 'waiting' ? Math.max(0, Math.ceil((new Date(job.next_attempt_at).getTime() - now) / 1000)) : 0;
  const targetTime = job?.state === 'waiting' ? new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: timezone }).format(new Date(job.next_attempt_at)) : '';
  const phaseIndex = job ? PHASES.indexOf(job.phase) : -1;

  return (
    <section className={`sync-strip ${running ? 'is-running' : ''}`} aria-label="Bookmark processing">
      <div className="sync-info">
        <div className="sync-heading">
          {running && <span className="pulse-dot" aria-hidden="true" />}
          <h2>{running ? 'Making sense of your saves…' : active ? 'Your progress is saved.' : 'Bring your bookmarks home.'}</h2>
        </div>
        <p className="sync-stats">
          {job
            ? `${job.imported} posts fetched · ${job.processed} processing steps · ${job.state === 'complete' ? 'Run finished' : job.phase}${job.skipped > 0 ? ` · ${job.skipped} unavailable skipped` : ''}`
            : 'Import from X, then organize and index automatically.'}
        </p>

        {job && (
          <div className="phase-track" aria-hidden="true">
            {PHASES.map((phase, idx) => (
              <span
                key={phase}
                className={`phase-step ${idx < phaseIndex || job.state === 'complete' ? 'is-done' : ''} ${idx === phaseIndex && job.state !== 'complete' ? 'is-current' : ''}`}
              >
                {phase}
              </span>
            ))}
          </div>
        )}
        {running && <div className="sweep-bar" aria-hidden="true"><span /></div>}

        <div role="status" aria-live="polite">
          {job?.state === 'waiting' && <p>{remaining > 0 ? `Provider pause. Try again at ${targetTime}.` : `Provider pause ended at ${targetTime}.`}</p>}
          {job?.last_error && <p className="notice">{job.last_error}</p>}
          {error && <p className="notice">{error}</p>}
        </div>
      </div>

      <div className="button-row">
        {running ? (
          <button className="button" onClick={() => { stop.current = true; }}>Pause after this step</button>
        ) : active ? (
          <button
            className="button primary"
            disabled={job.state === 'waiting' && remaining > 0}
            onClick={() => run(job.state === 'failed' ? 'retry' : 'continue')}
          >
            {job.state === 'failed' ? 'Retry processing' : job.state === 'waiting' && remaining > 0 ? `Waiting (${remaining}s)` : 'Continue processing'}
          </button>
        ) : (
          <>
            <button className="button primary" onClick={() => run('sync')}>Sync from X</button>
            <button className="button" onClick={() => run('full')}>Full re-sync</button>
            <button className="button" onClick={() => run('classify')}>Process pending</button>
          </>
        )}
      </div>
    </section>
  );
}
