import Link from 'next/link';
import { pageUser } from '@/lib/auth';
import { Navigation } from '@/components/navigation';
export const dynamic='force-dynamic';
export default async function DashboardLayout({children}:{children:React.ReactNode}) {
  const user=await pageUser();
  return <div className="workspace"><header className="topbar"><Link className="brand" href="/dashboard"><span className="brand-mark" aria-hidden="true"/>BookmarkOS</Link><div className="top-actions"><Link href="/dashboard/search" className="search-shortcut"><span className="search-glyph" aria-hidden="true"/>Search bookmarks</Link><Link href="/dashboard/settings" className="account" title="Account settings">@{user.handle}</Link><form action="/api/auth/logout" method="post"><button className="text-button" type="submit">Sign out</button></form></div></header><Navigation/><main id="main" className="workspace-main">{children}</main><footer className="workspace-footer"><span>Your bookmarks. Your next move.</span><Link href="/dashboard/settings">Connection & settings</Link></footer></div>;
}
