'use client';
export default function ErrorPage({reset}:{reset:()=>void}) { return <main id="main" className="empty-state"><h1>BookmarkOS couldn’t connect.</h1><p>Check the private service settings and database connection, then try again.</p><button className="button" onClick={reset}>Try again</button></main>; }
