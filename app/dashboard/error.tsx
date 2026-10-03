'use client';
export default function ErrorPage({reset}:{reset:()=>void}) { return <div className="empty-state" role="alert"><h1>Your workspace couldn’t load.</h1><p>Your saved records have not been changed. Check the connection and try again.</p><button className="button" onClick={reset}>Try again</button></div>; }
