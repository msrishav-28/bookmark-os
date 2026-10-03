import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import { isConfigured } from '@/lib/env';
export const dynamic='force-dynamic';
export default async function Home({searchParams}:{searchParams:Promise<Record<string,string|undefined>>}) {
  if(await currentUser()) redirect('/dashboard');
  const configured=isConfigured();
  const params=await searchParams;
  return <div className="landing-wrap">
    <header className="topbar"><Link className="brand" href="/" aria-label="BookmarkOS home"><span className="brand-mark" aria-hidden="true"/>BookmarkOS</Link><span className="meta">YOUR PRIVATE WORKSPACE</span></header>
    <main id="main" className="landing">
      <div className="landing-copy"><h1>Saved for later.<br/><span>Ready for what’s next.</span></h1>
        <p>Give your X bookmarks a second life. Find the opportunity, revisit the idea, and take the next step.</p>
        {configured?<a className="button primary large" href="/api/auth">Connect your X account <span aria-hidden="true">↗</span></a>:<div className="setup-note"><h2>Your workspace is ready to connect.</h2><p>Add your private service settings, then run the setup check. Connection instructions are in <code>HANDOVER.txt</code>.</p></div>}
        {params.connection==='cancelled'&&<p role="status">Connection cancelled. You can try again whenever you’re ready.</p>}
        <p className="fine-print">One account. A space of your own.<br/>Bookmark text is sent to OpenAI to organize it and enable search.</p>
      </div>
      <div className="landing-art" aria-label="BookmarkOS organizes saved posts into opportunities, tools, and resources">
        <div className="art-glow"/><div className="command-window"><div className="window-top"><span className="brand-mark"/><span>From a save to a next step</span></div>
          <div className="command-input"><span className="search-glyph" aria-hidden="true"/>Find something worth returning to<span className="keycap">↵</span></div>
          <div className="flow-row"><span className="flow-number">01</span><div><strong>Collect</strong><p>Your bookmarks, together.</p></div></div>
          <div className="flow-row"><span className="flow-number">02</span><div><strong>Make sense of it</strong><p>Roles. Hackathons. Tools. Resources.</p></div><span className="ai-tag">AI</span></div>
          <div className="flow-row"><span className="flow-number">03</span><div><strong>Move it forward</strong><p>Track deadlines and your next action.</p></div></div>
        </div>
      </div>
    </main><footer className="landing-footer"><span>BookmarkOS</span><span>Less collecting. More doing.</span></footer>
  </div>;
}
