import Link from 'next/link';
import type { Bookmark } from '@/lib/schema';
import { bookmarkTitle, bookmarkDeadline, formatDate } from '@/lib/utils';
export function BookmarkCard({bookmark:b,timezone}:{bookmark:Bookmark;timezone:string}) {
  const deadline=bookmarkDeadline(b);
  return <article className="bookmark-row"><div className="bookmark-symbol" aria-hidden="true">{b.category==='roles'?'R':b.category==='hackathons'?'H':b.category==='tools'?'T':b.category==='resources'?'L':'?'}</div><div className="bookmark-content"><div className="row-meta"><span>{b.category||'Pending'}</span>{b.author_handle&&<span>@{b.author_handle}</span>}{b.manual_override&&<span>Reviewed</span>}</div><h3><Link href={`/dashboard/bookmarks/${b.id}`}>{bookmarkTitle(b)}</Link></h3><p className="excerpt">{b.category==='tools'&&b.tools?.one_line_desc?b.tools.one_line_desc:b.text||'No text was provided by X.'}</p><div className="row-meta">{deadline?<span>Closes {formatDate(deadline,timezone)}</span>:<span>Imported {formatDate(b.imported_at,timezone)}</span>}{b.category==='roles'&&<span className="badge">{b.status}</span>}{b.is_archived&&<span className="badge">Archived</span>}{b.last_error&&<span className="badge">Needs attention</span>}</div></div><Link className="row-open" href={`/dashboard/bookmarks/${b.id}`} aria-label={`Open ${bookmarkTitle(b)}`}>↗</Link></article>;
}
