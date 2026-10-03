import Link from 'next/link';
export default function NotFound() { return <main id="main" className="empty-state"><h1>Nothing here.</h1><p>This page or bookmark isn’t available.</p><Link className="button" href="/dashboard">Return to workspace</Link></main>; }
