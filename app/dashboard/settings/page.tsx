import { SettingsForm } from '@/components/settings-form';
import { pageUser } from '@/lib/auth';
import { getSql } from '@/lib/db';
import { env } from '@/lib/env';
import { activeClassificationModel, activeEmbeddingModel } from '@/lib/llm';
import { jobSchema } from '@/lib/schema';
import { formatDate } from '@/lib/utils';

export default async function Settings() {
  const user = await pageUser();
  const settings = env();
  const sql = getSql();
  const rows = await sql`
    SELECT id::text,phase,state,mode,imported,processed,skipped,last_error,updated_at::text,next_attempt_at::text
    FROM jobs
    WHERE user_id=${user.id}
    ORDER BY id DESC
    LIMIT 20
  `;
  const jobs = rows.map(row => jobSchema.parse(row));

  return (
    <>
      <div className="page-heading compact">
        <div>
          <h1>Connection &amp; settings</h1>
          <p>Preferences, connection, and processing history.</p>
        </div>
      </div>

      <div className="settings-columns">
        <section>
          <h2>Your preferences</h2>
          <SettingsForm user={user} />
        </section>
        <section className="connection-panel">
          <h2>Connected to X</h2>
          <p>@{user.handle}</p>
          <p>Last full import: {user.last_synced_at ? formatDate(user.last_synced_at, user.timezone) : 'Not yet completed'}</p>
          <a href="/api/auth" className="button">Reconnect X</a>
          <hr />
          <h3>Daily processing</h3>
          <p>
            {settings.BACKGROUND_ENABLED === 'true'
              ? 'Enabled in server settings. The daily run is scheduled for the 02:00 UTC hour.'
              : 'Paused in server settings. Manual importing and processing remain available.'}
          </p>
          <p className="fine-print">The hosting scheduler must be configured for automatic runs. Closing a manual processing page saves progress; use Continue processing to resume.</p>
          <hr />
          <h3>AI processing</h3>
          <p>Provider: {settings.LLM_PROVIDER}</p>
          <p>Classification model: {activeClassificationModel()}</p>
          <p>Embedding model: {activeEmbeddingModel()}</p>
        </section>
      </div>

      <section>
        <div className="section-title"><h2>Export library</h2></div>
        <p>
          <a className="button" href="/api/export?format=json">Download JSON</a>{' '}
          <a className="button" href="/api/export?format=csv">Download CSV</a>
        </p>
      </section>

      <section>
        <div className="section-title">
          <h2>Recent processing</h2>
          <span className="meta">LAST 20 RUNS</span>
        </div>
        {jobs.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Updated</th>
                  <th>State</th>
                  <th>Mode</th>
                  <th>Fetched</th>
                  <th>Steps</th>
                  <th>Skipped</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map(job => (
                  <tr key={job.id}>
                    <td>{formatDate(job.updated_at, user.timezone)}</td>
                    <td>{job.state}</td>
                    <td>{job.mode}</td>
                    <td>{job.imported}</td>
                    <td>{job.processed}</td>
                    <td>{job.skipped}</td>
                    <td>{job.last_error || job.phase}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="quiet-empty">No processing runs yet. Start with Sync from X on the overview.</p>
        )}
      </section>
    </>
  );
}
