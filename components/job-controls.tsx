'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { jobSchema, type Job } from '@/lib/schema';
export function JobControls({initialJob}:{initialJob:Job|null}) {
  const [job,setJob]=useState(initialJob);
  const [running,setRunning]=useState(false);
  const [error,setError]=useState('');
  const stop=useRef(false);
  const router=useRouter();
  async function request(url:string,payload?:object) {
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload||{})});
    const data:unknown=await response.json();
    if(!response.ok) throw new Error(typeof data==='object'&&data&&'error' in data?String(data.error):'Processing could not start.');
    if(typeof data!=='object'||!data||!('job' in data)) throw new Error('Could not read processing progress. Refresh to check it.');
    return data.job===null?null:jobSchema.parse(data.job);
  }
  async function run(kind:'sync'|'classify'|'continue'|'retry') {
    setRunning(true); setError(''); stop.current=false;
    try {
      let next=kind==='sync'||kind==='classify'?await request(`/api/${kind}`):await request('/api/jobs',{action:kind});
      setJob(next);
      while(next && !['complete','failed','waiting'].includes(next.state) && !stop.current) {
        next=await request('/api/jobs',{action:'continue'}); setJob(next);
        await new Promise(resolve=>setTimeout(resolve,1100));
      }
      router.refresh();
    } catch(e) { setError(e instanceof Error?e.message:'Processing interrupted. Progress is saved.'); }
    finally { setRunning(false); }
  }
  const active=job&&job.state!=='complete';
  return <section className="sync-strip" aria-label="Bookmark processing"><div><h2>{running?'Making sense of your saves…':active?'Your progress is saved.':'Bring your bookmarks home.'}</h2><p>{job?`${job.imported} posts fetched · ${job.processed} processing steps · ${job.state==='complete'?'Run finished':job.phase}`:'Import from X, then organize and index automatically.'}</p>
    <div role="status" aria-live="polite">{job?.state==='waiting'&&<p>Provider pause. Try again after {new Date(job.next_attempt_at).toLocaleTimeString()}.</p>}{job?.last_error&&<p className="notice">{job.last_error}</p>}{error&&<p className="notice">{error}</p>}</div></div>
    <div className="button-row">{running?<button className="button" onClick={()=>{stop.current=true;}}>Pause after this step</button>:active?<button className="button primary" onClick={()=>run(job.state==='failed'?'retry':'continue')}>{job.state==='failed'?'Retry processing':'Continue processing'}</button>:<><button className="button primary" onClick={()=>run('sync')}>Sync from X <span aria-hidden="true">↻</span></button><button className="button" onClick={()=>run('classify')}>Process pending</button></>}</div>
  </section>;
}
