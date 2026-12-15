import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { isConfigured } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (await currentUser()) redirect('/dashboard');
  const configured = isConfigured();
  const params = await searchParams;

  return (
    <div className="landing-shell">
      <div className="hero-backdrop" aria-hidden="true" />
      <div className="hero-beam" aria-hidden="true" />
      <div className="landing-wrap">
        <header className="topbar">
          <Link className="brand" href="/" aria-label="BookmarkOS home">
            <span className="brand-mark" aria-hidden="true" />
            BookmarkOS
          </Link>
          <span className="meta">PRIVATE WORKSPACE</span>
        </header>

        <main id="main" className="landing">
          <div className="landing-copy">
            <h1>
              Saved for later.
              <br />
              <span>Ready for what’s next.</span>
            </h1>
            <p>Give your X bookmarks a second life. Find the opportunity, revisit the idea, and take the next step.</p>

            {configured ? (
              <a className="button primary large" href="/api/auth">
                Connect your X account <span aria-hidden="true">↗</span>
              </a>
            ) : (
              <div className="setup-note">
                <h2>Complete local setup to connect X</h2>
                <p>No live credentials are configured yet. Follow these four steps:</p>
                <ol>
                  <li>Copy <code>.env.example</code> to <code>.env.local</code> and add your Neon, X, and Gemini/OpenAI keys.</li>
                  <li>Run <code>npm run setup:check</code> to validate configuration formats.</li>
                  <li>Run <code>npm run db:migrate</code> to install the PostgreSQL baseline.</li>
                  <li>Restart or refresh this page and connect your X account.</li>
                </ol>
              </div>
            )}

            {params.connection === 'cancelled' && (
              <p role="status">Connection cancelled. You can try again whenever you’re ready.</p>
            )}

            <p className="fine-print">
              One account. A space of your own.
              <br />
              Bookmark text is sent to your configured AI provider to organize and index your library.
            </p>
          </div>

          <div className="landing-art" aria-label="BookmarkOS organizes saved posts into opportunities, tools, and resources">
            <div className="command-window">
              <div className="window-top">
                <span className="brand-mark" />
                <span>From a save to a next step</span>
              </div>
              <div className="command-input">
                <span className="search-glyph" aria-hidden="true" />
                Find something worth returning to
                <span className="keycap">⌘K</span>
              </div>
              <div className="flow-row">
                <span className="flow-number">01</span>
                <div>
                  <strong>Collect</strong>
                  <p>Incremental X sync with quoted posts and long notes.</p>
                </div>
              </div>
              <div className="flow-row">
                <span className="flow-number">02</span>
                <div>
                  <strong>Make sense of it</strong>
                  <p>Roles. Hackathons. Tools. Resources.</p>
                </div>
                <span className="ai-tag">AI</span>
              </div>
              <div className="flow-row">
                <span className="flow-number">03</span>
                <div>
                  <strong>Move it forward</strong>
                  <p>Track deadlines, search by meaning, and export anytime.</p>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="landing-footer">
          <span>BookmarkOS</span>
          <span>Open-source · Single-owner · Vercel + Neon + pgvector</span>
        </footer>
      </div>
    </div>
  );
}
