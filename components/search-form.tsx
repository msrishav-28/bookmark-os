'use client';
import { useState } from 'react';
import { z } from 'zod';
import { bookmarkSchema, type Bookmark } from '@/lib/schema';
import { BookmarkCard } from './bookmark-card';
export function SearchForm({timezone}:{timezone:string}) {
  const [mode,setMode]=useState('semantic');const [pending,setPending]=useState(false);const [error,setError]=useState('');const [items,setItems]=useState<Bookmark[]|null>(null);
  async function search(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();const form=new FormData(event.currentTarget);setPending(true);setError('');setItems(null);
    try {
      const response=await fetch('/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:form.get('query'),mode,includeArchived:form.get('archived')==='on'})});
      const data=await response.json();if(!response.ok) throw new Error(data.error||'Search could not finish.');
      setItems(z.array(bookmarkSchema).parse(data.items));
    } catch(e) {setError(e instanceof Error?e.message:'Search could not finish.');} finally {setPending(false);}
  }
  return <><form className="search-form" onSubmit={search}><label className="sr-only" htmlFor="query">Search your bookmarks</label><div className="big-search"><span className="search-glyph" aria-hidden="true"/><input id="query" name="query" required minLength={2} maxLength={300} placeholder="What are you looking for?"/><button className="button primary" disabled={pending}>{pending?'Searching…':'Search'}</button></div><div className="search-options"><label>Search by<select value={mode} onChange={e=>{setMode(e.target.value);setItems(null);}}><option value="semantic">Meaning</option><option value="keyword">Exact words</option></select></label><label className="checkbox-label"><input type="checkbox" name="archived"/>Include archive</label></div></form>
    {error&&<div role="alert" className="notice"><p>{error}</p>{mode==='semantic'&&<button className="text-button" onClick={()=>setMode('keyword')}>Switch to exact words and search again</button>}</div>}
    <div aria-live="polite">{pending?<div className="empty-state"><div className="loader"/><p>Looking through your library…</p></div>:items===null?<div className="search-guidance"><h2>You remember the idea.<br/><span>We’ll help find the save.</span></h2><p>Try “remote internships for students” or “a tool for building APIs”. Meaning search includes posts whose search indexing has finished.</p></div>:items.length?<><p className="row-meta">{items.length} results · up to 30 shown · {mode==='semantic'?'ranked by meaning':'matching words'}</p>{items.map(b=><BookmarkCard key={b.id} bookmark={b} timezone={timezone}/>)}</>:<div className="empty-state"><h2>No matches yet.</h2><p>Try fewer words, include the archive, or finish processing pending bookmarks.</p></div>}</div>
  </>;
}
