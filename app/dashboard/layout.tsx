import Link from 'next/link';
import { pageUser } from '@/lib/auth';
import { Navigation } from '@/components/navigation';
import { CommandPalette } from '@/components/command-palette';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await pageUser();
  return (
    <div className="workspace">
      <header className="topbar">
        <Link className="brand" href="/dashboard">
          <span className="brand-mark" aria-hidden="true" />
          BookmarkOS
        </Link>
        <div className="top-actions">
          <CommandPalette />
          <Link href="/dashboard/search" className="search-shortcut" aria-label="Search bookmarks">
            <span className="search-glyph" aria-hidden="true" />
            <span className="cmd-label">Search</span>
          </Link>
          <Link href="/dashboard/settings" className="account" title="Connection & settings">
            @{user.handle}
          </Link>
          <form action="/api/auth/logout" method="post">
            <button className="text-button" type="submit">Sign out</button>
          </form>
        </div>
      </header>
      <Navigation />
      <main id="main" className="workspace-main">{children}</main>
      <footer className="workspace-footer">
        <span>Your bookmarks · Your next move</span>
        <span>
          <Link href="/dashboard/settings">Connection &amp; settings</Link> | <a href="/api/export?format=json">Export JSON</a>
        </span>
      </footer>
    </div>
  );
}
