import Link from 'next/link';
import type { Bookmark } from '@/lib/schema';
import { bookmarkTitle, bookmarkDeadline, formatDate } from '@/lib/utils';
import { SpotlightSurface } from './spotlight-surface';

export function BookmarkCard({ bookmark: b, timezone, returnTo }: { bookmark: Bookmark; timezone: string; returnTo?: string }) {
  const deadline = bookmarkDeadline(b);
  const href = returnTo
    ? `/dashboard/bookmarks/${b.id}?from=${encodeURIComponent(returnTo)}`
    : `/dashboard/bookmarks/${b.id}`;
  const symbol = b.category === 'roles' ? 'R' : b.category === 'hackathons' ? 'H' : b.category === 'tools' ? 'T' : b.category === 'resources' ? 'L' : '?';

  return (
    <SpotlightSurface as="article" className="bookmark-row">
      <div className="bookmark-symbol" aria-hidden="true">{symbol}</div>
      <div className="bookmark-content">
        <div className="row-meta">
          <span>{b.category || 'Pending'}</span>
          {b.author_handle && <span>@{b.author_handle}</span>}
          {b.quoted_text && <span className="badge">Quoted post</span>}
          {b.media_urls.length > 0 && <span className="badge">{b.media_urls.length} media</span>}
          {b.manual_override && <span>Reviewed</span>}
        </div>
        <h3><Link href={href}>{bookmarkTitle(b)}</Link></h3>
        <p className="excerpt">
          {b.category === 'tools' && b.tools?.one_line_desc
            ? b.tools.one_line_desc
            : b.text || b.quoted_text || 'No text was provided by X.'}
        </p>
        <div className="row-meta">
          {deadline ? <span>Closes {formatDate(deadline, timezone)}</span> : <span>Imported {formatDate(b.imported_at, timezone)}</span>}
          {b.category === 'roles' && <span className="badge">{b.status}</span>}
          {b.is_archived && <span className="badge">Archived</span>}
          {b.last_error && <span className="badge">Needs attention</span>}
        </div>
      </div>
      <Link className="row-open" href={href} aria-label={`Open ${bookmarkTitle(b)}`}>↗</Link>
    </SpotlightSurface>
  );
}
