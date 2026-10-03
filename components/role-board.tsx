'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { statuses, type Bookmark, type RoleStatus } from '@/lib/schema';
import { bookmarkTitle, formatDate } from '@/lib/utils';
export function RoleBoard({items,timezone,board}:{items:Bookmark[];timezone:string;board:boolean}) {
  const [pending,setPending]=useState<string|null>(null); const [error,setError]=useState(''); const router=useRouter();
  async function update(b:Bookmark,status:RoleStatus) {
    setPending(b.id);setError('');
    try {
      const response=await fetch(`/api/bookmarks/${b.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'status',status,version:b.version})});
      if(!response.ok) { const data=await response.json();throw new Error(data.error||'Could not save the status.'); }
      router.refresh();
    } catch(e) { setError(e instanceof Error?e.message:'Could not save.'); } finally {setPending(null);}
  }
  function control(b:Bookmark) {return <select aria-label={`Status for ${bookmarkTitle(b)}`} value={b.status} disabled={pending!==null} onChange={e=>update(b,statuses.find(s=>s===e.target.value)||'saved')}>{statuses.map(s=><option key={s}>{s}</option>)}</select>;}
  return <>{error&&<p className="notice" role="alert">{error}</p>}{board?<div className="kanban">{statuses.map(status=><section key={status} className="kanban-column"><h2>{status}<span>{items.filter(b=>b.status===status).length}</span></h2>{items.filter(b=>b.status===status).map(b=><article className="kanban-card" key={b.id}><p className="row-meta">{b.roles?.company||'Company not specified'}</p><h3><Link href={`/dashboard/bookmarks/${b.id}`}>{bookmarkTitle(b)}</Link></h3><p className="muted">{b.roles?.location||'Location not specified'}</p><p className="row-meta">{b.roles?.deadline?`Closes ${formatDate(b.roles.deadline,timezone)}`:'No known deadline'}</p>{control(b)}</article>)}{!items.some(b=>b.status===status)&&<p className="muted">No roles on this page.</p>}</section>)}</div>:<div className="table-scroll"><table><thead><tr><th>Opportunity</th><th>Location</th><th>Deadline</th><th>Status</th></tr></thead><tbody>{items.map(b=><tr key={b.id}><td><Link className="table-title" href={`/dashboard/bookmarks/${b.id}`}>{bookmarkTitle(b)}</Link><span className="row-meta">{b.roles?.company||'Company not specified'}</span></td><td>{b.roles?.location||'Not specified'}</td><td>{formatDate(b.roles?.deadline??null,timezone)}</td><td>{control(b)}</td></tr>)}</tbody></table></div>}</>;
}
