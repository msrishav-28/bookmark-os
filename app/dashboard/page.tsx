import Link from 'next/link';
import { pageUser } from '@/lib/auth';
import { overview } from '@/lib/bookmarks';
import { latestJob } from '@/lib/jobs';
import { bookmarkDeadline, bookmarkTitle, formatDate } from '@/lib/utils';
import { BookmarkCard } from '@/components/bookmark-card';
import { JobControls } from '@/components/job-controls';

export default async function Dashboard() {
  const user = await pageUser();
  const [data, job] = await Promise.all([overview(user), latestJob(user.id)]);

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            A little less lost.
            <br />
            <span>A lot more useful.</span>
          </h1>
          <p>Your saved opportunities, ideas, and next steps.</p>
        </div>
        <span className="meta">
          {user.last_synced_at ? `LAST SYNC ${formatDate(user.last_synced_at, user.timezone)}` : 'READY FOR YOUR FIRST IMPORT'}
        </span>
      </div>

      <div className="stats-line">
        <span><strong>{data.counts.total}</strong> saved</span>
        <span><strong>{data.counts.organized}</strong> organized</span>
        <Link href="/dashboard/review"><strong>{data.counts.review}</strong> to review</Link>
        {data.counts.failed > 0 && <Link href="/dashboard/review">{data.counts.failed} need attention</Link>}
        {data.counts.archived > 0 && <Link href="/dashboard/archive"><strong>{data.counts.archived}</strong> archived</Link>}
      </div>

      <JobControls initialJob={job} timezone={user.timezone} />

      <section className="deadline-section">
        <div className="section-title">
          <h2>On the horizon</h2>
          <span className="meta">NEXT 7 DAYS</span>
        </div>
        {data.deadlines.length ? (
          <div className="deadline-list">
            {data.deadlines.map(b => (
              <Link key={b.id} className="deadline-item" href={`/dashboard/bookmarks/${b.id}?from=${encodeURIComponent('/dashboard')}`}>
                <span className="deadline-date">{formatDate(bookmarkDeadline(b), user.timezone)}</span>
                <strong>{bookmarkTitle(b)}</strong>
                <span className="row-meta">{b.category}</span>
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="quiet-empty">
            <h3>A clear week ahead.</h3>
            <p>No known deadlines in the next seven days. Undated opportunities remain in their category.</p>
          </div>
        )}
      </section>

      <div className="overview-columns">
        <section>
          <div className="section-title">
            <h2>Recently collected</h2>
            <Link href="/dashboard/search">Find a bookmark ↗</Link>
          </div>
          {data.recent.length ? (
            data.recent.map(b => <BookmarkCard key={b.id} bookmark={b} timezone={user.timezone} returnTo="/dashboard" />)
          ) : (
            <div className="quiet-empty">
              <h3>Your next good find belongs here.</h3>
              <p>Use Sync from X to bring in your bookmarks. Nothing will be removed from X.</p>
            </div>
          )}
        </section>

        <aside className="weekly-summary">
          <h2>Your week, collected.</h2>
          <p>New imports in the last seven days.</p>
          {data.weekly.length ? (
            <ul>
              {data.weekly.map(item => (
                <li key={item.category}>
                  <span>{item.category === 'unsorted' ? 'Needs review' : item.category}</span>
                  <strong>{item.count}</strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Your first weekly summary will appear after an import.</p>
          )}
          <div className="weekly-foot">
            <span className="ai-tag">AI</span>
            <p>Automatic suggestions are a starting point. You can review and correct every detail.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
