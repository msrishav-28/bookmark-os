import Link from 'next/link';
import { pageUser } from '@/lib/auth';
import { overview } from '@/lib/bookmarks';
import { latestJob } from '@/lib/jobs';
import { bookmarkDeadline, bookmarkTitle, formatDate } from '@/lib/utils';
import { BookmarkCard } from '@/components/bookmark-card';
import { JobControls } from '@/components/job-controls';
import { SpotlightSurface } from '@/components/spotlight-surface';

export default async function Dashboard() {
  const user = await pageUser();
  const [data, job] = await Promise.all([overview(user), latestJob(user.id)]);
  const total = data.counts.total;
  const organizedPct = total > 0 ? Math.round((data.counts.organized / total) * 100) : 0;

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

      <section className="bento-grid" aria-label="Library overview">
        <SpotlightSurface className="bento-tile bento-hero">
          <div className="bento-head">
            <span className="meta">TOTAL SAVED</span>
            <span className="bento-pill">{organizedPct}% organized</span>
          </div>
          <div className="bento-value">{total}</div>
          <div className="bento-meter" aria-hidden="true">
            <span style={{ width: `${organizedPct}%` }} />
          </div>
          <p className="fine-print">Bookmarks synced from @{user.handle}</p>
        </SpotlightSurface>

        <SpotlightSurface className="bento-tile">
          <div className="bento-head">
            <span className="meta">ORGANIZED</span>
            <svg className="bento-ring" viewBox="0 0 36 36" aria-hidden="true">
              <circle cx="18" cy="18" r="14" className="ring-track" />
              <circle
                cx="18"
                cy="18"
                r="14"
                className="ring-fill"
                strokeDasharray={`${Math.round((organizedPct / 100) * 88)} 88`}
              />
            </svg>
          </div>
          <div className="bento-value">{data.counts.organized}</div>
          <p className="fine-print">Roles, hackathons, tools, and resources</p>
        </SpotlightSurface>

        <Link href="/dashboard/review" className={`bento-link ${data.counts.review > 0 || data.counts.failed > 0 ? 'bento-coral' : ''}`}>
          <SpotlightSurface className="bento-tile">
            <div className="bento-head">
              <span className="meta">NEEDS REVIEW</span>
              <span className="bento-arrow" aria-hidden="true">↗</span>
            </div>
            <div className="bento-value">{data.counts.review}</div>
            <p className="fine-print">
              {data.counts.failed > 0
                ? `${data.counts.review} to review · ${data.counts.failed} need attention`
                : `${data.counts.review} to review`}
            </p>
          </SpotlightSurface>
        </Link>

        <Link href="/dashboard/archive" className="bento-link">
          <SpotlightSurface className="bento-tile">
            <div className="bento-head">
              <span className="meta">ARCHIVE</span>
              <span className="bento-arrow" aria-hidden="true">↗</span>
            </div>
            <div className="bento-value">{data.counts.archived}</div>
            <p className="fine-print">{data.counts.archived} archived</p>
          </SpotlightSurface>
        </Link>
      </section>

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
                <span className="row-arrow" aria-hidden="true">↗</span>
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
            <div className="bookmark-list">
              {data.recent.map(b => <BookmarkCard key={b.id} bookmark={b} timezone={user.timezone} returnTo="/dashboard" />)}
            </div>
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
