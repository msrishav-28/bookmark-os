import { pageUser } from '@/lib/auth';
import { env } from '@/lib/env';
import { getSql } from '@/lib/db';
import { jobSchema } from '@/lib/schema';
import { formatDate } from '@/lib/utils';
import { SettingsForm } from '@/components/settings-form';
export default async function Settings() {
  const user=await pageUser();const sql=getSql();
  const rows=await sql`SELECT id::text,phase,state,imported,processed,last_error,updated_at::text,next_attempt_at::text FROM jobs WHERE user_id=${user.id} ORDER BY id DESC LIMIT 20`;
  const jobs=rows.map(row=>jobSchema.parse(row));
  return <><div className="page-heading compact"><div><h1>A space that fits you.</h1><p>Preferences, connection, and processing history.</p></div></div><div className="settings-columns"><section><h2>Your preferences</h2><SettingsForm user={user}/></section><section className="connection-panel"><h2>Connected to X</h2><p>@{user.handle}</p><p>Last full import: {user.last_synced_at?formatDate(user.last_synced_at,user.timezone):'Not yet completed'}</p><a href="/api/auth" className="button">Reconnect X</a><hr/><h3>Daily processing</h3><p>{env().BACKGROUND_ENABLED==='true'?'Enabled in server settings. The daily run is scheduled for the 02:00 UTC hour.':'Paused in server settings. Manual importing and processing remain available.'}</p><p className="fine-print">The hosting scheduler must be configured for automatic runs. Closing a manual processing page saves progress; use Continue processing to resume.</p></section></div><section><div className="section-title"><h2>Recent processing</h2><span className="meta">LAST 20 RUNS</span></div>{jobs.length?<div className="table-scroll"><table><thead><tr><th>Updated</th><th>State</th><th>Fetched</th><th>Steps</th><th>Details</th></tr></thead><tbody>{jobs.map(job=><tr key={job.id}><td>{formatDate(job.updated_at,user.timezone)}</td><td>{job.state}</td><td>{job.imported}</td><td>{job.processed}</td><td>{job.last_error||job.phase}</td></tr>)}</tbody></table></div>:<p className="quiet-empty">No processing runs yet. Start with Sync from X on the overview.</p>}</section></>;
}
