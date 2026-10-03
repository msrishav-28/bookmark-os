'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { bookmarkSchema, categories, editSchema, type Bookmark, type Category } from '@/lib/schema';
import { bookmarkTitle, eligibility, formatDate } from '@/lib/utils';
type Field={key:string;label:string;type?:'boolean'|'number'|'array'|'url'|'deadline';options?:string[]};
const fields:Record<Exclude<Category,'unsorted'>,Field[]>={
  roles:[{key:'company',label:'Company'},{key:'title',label:'Role title'},{key:'location',label:'Location'},{key:'remote',label:'Fully remote',type:'boolean'},{key:'stipend',label:'Compensation'},{key:'eligibility',label:'Eligibility as stated in the post'},{key:'apply_link',label:'Application link',type:'url'},{key:'deadline',label:'Application deadline',type:'deadline'},{key:'poster_handle',label:'Contact handle'}],
  hackathons:[{key:'event_name',label:'Event name'},{key:'mode',label:'Participation',options:['online','offline','hybrid']},{key:'reg_deadline',label:'Registration deadline',type:'deadline'},{key:'event_dates',label:'Event dates (comma separated)',type:'array'},{key:'prize',label:'Prizes'},{key:'team_size',label:'Maximum team size',type:'number'},{key:'link',label:'Event link',type:'url'}],
  tools:[{key:'name',label:'Tool name'},{key:'pricing_model',label:'Pricing',options:['free','freemium','paid','open_source','trial']},{key:'url',label:'Product link',type:'url'},{key:'one_line_desc',label:'Description'}],
  resources:[{key:'topic_tags',label:'Topic tags (comma separated)',type:'array'},{key:'type',label:'Format',options:['thread','article','repo','video','other']},{key:'skill_level',label:'Skill level',options:['beginner','intermediate','advanced']}],
};
export function BookmarkEditor({initial,timezone,year}:{initial:Bookmark;timezone:string;year:number}) {
  const [bookmark,setBookmark]=useState(initial);const [category,setCategory]=useState<Category>(initial.category||'unsorted');
  const [pending,setPending]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');const router=useRouter();
  const currentFields=category==='unsorted'?[]:fields[category];
  function existing(key:string) {
    if(category==='unsorted') return '';
    const value=bookmark[category];
    if(!value) return '';
    const entry=Object.entries(value).find(([name])=>name===key)?.[1];
    return entry==null?'':Array.isArray(entry)?entry.join(', '):String(entry);
  }
  async function mutate(payload:object) {
    setPending(true);setMessage('');setError('');
    try {
      const response=await fetch(`/api/bookmarks/${bookmark.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||'Your change could not be saved.');
      const updated=bookmarkSchema.parse(data.bookmark);setBookmark(updated);setCategory(updated.category||'unsorted');
      setMessage('Saved.');router.refresh();
    } catch(e) { setError(e instanceof Error?e.message:'Your change could not be saved.'); } finally { setPending(false); }
  }
  async function save(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();const form=new FormData(event.currentTarget);const details:Record<string,unknown>={};
    for(const field of currentFields) {
      const value=String(form.get(field.key)||'').trim();
      details[field.key]=!value?null:field.type==='boolean'?value==='true':field.type==='number'?Number(value):field.type==='array'?value.split(',').map(v=>v.trim()).filter(Boolean):value;
    }
    const parsed=editSchema.safeParse({version:bookmark.version,category,roles:null,hackathons:null,tools:null,resources:null,...(category==='unsorted'?{}:{[category]:details})});
    if(!parsed.success) { setError(parsed.error.issues.map(issue=>`${issue.path.join(' / ')}: ${issue.message}`).join(' '));return; }
    await mutate({action:'edit',data:parsed.data});
  }
  const external=bookmark.category==='roles'?bookmark.roles?.apply_link:bookmark.category==='hackathons'?bookmark.hackathons?.link:bookmark.category==='tools'?bookmark.tools?.url:null;
  return <><div className="page-heading compact"><div><div className="row-meta"><span>{bookmark.category||'Unsorted'}</span><span>Imported {formatDate(bookmark.imported_at,timezone)}</span></div><h1 className="detail-title">{bookmarkTitle(bookmark)}</h1></div><div className="button-row">{external&&<a className="button primary" href={external} target="_blank" rel="noopener noreferrer">Open link ↗</a>}<a className="button" href={`https://x.com/i/status/${bookmark.x_post_id}`} target="_blank" rel="noopener noreferrer">Original post ↗</a></div></div>
    <div className="detail-columns"><aside className="source-post"><h2>The original save</h2>{bookmark.author_handle&&<p>@{bookmark.author_handle}</p>}<blockquote>{bookmark.text||'This saved post has no text.'}</blockquote>{bookmark.published_at&&<p className="row-meta">Published {formatDate(bookmark.published_at,timezone)}</p>}<div className="source-footer"><span className="ai-tag">AI</span><p>{bookmark.manual_override?'You reviewed these details. Imports will preserve your changes.':bookmark.confidence_score!==null?`Automatic confidence: ${Math.round(bookmark.confidence_score*100)}%. Verify important dates and eligibility against the source.`:'Automatic review has not finished yet.'}</p></div>{bookmark.roles?.eligibility&&<p>Graduation-year signal: <strong>{eligibility(bookmark.roles.eligibility,year)}</strong>. This is not an eligibility guarantee.</p>}{bookmark.last_error&&<p className="notice">{bookmark.last_error}</p>}</aside>
    <section className="editor"><h2>Make it yours</h2><p>Keep what’s useful. Correct what needs a second look.</p><form onSubmit={save}><label>Category<select value={category} onChange={e=>setCategory(categories.find(c=>c===e.target.value)||'unsorted')}>{categories.map(c=><option key={c} value={c}>{c==='unsorted'?'Unsorted':c}</option>)}</select></label>
      <div key={`${category}-${bookmark.version}`} className="form-grid">{currentFields.map(field=><label key={field.key}>{field.label}{field.options||field.type==='boolean'?<select name={field.key} defaultValue={existing(field.key)}><option value="">Not specified</option>{field.type==='boolean'?<><option value="true">Yes</option><option value="false">No</option></>:field.options?.map(v=><option key={v}>{v}</option>)}</select>:<input name={field.key} type={field.type==='number'?'number':field.type==='url'?'url':'text'} min={field.type==='number'?1:undefined} maxLength={field.type==='url'?2048:2000} defaultValue={existing(field.key)} placeholder={field.type==='deadline'?'YYYY-MM-DD or timestamp with timezone':''}/>}</label>)}</div>
      {category==='unsorted'&&<p>This item will remain unsorted and count as reviewed. It won’t be repeatedly sent for automatic classification.</p>}
      <div className="form-actions"><button className="button primary" type="submit" disabled={pending}>Save reviewed details</button><span role="status">{message}</span></div>
    </form>{error&&<p className="notice" role="alert">{error}</p>}<div className="secondary-actions"><button className="text-button" disabled={pending} onClick={()=>mutate({action:bookmark.is_archived?'restore':'archive',version:bookmark.version})}>{bookmark.is_archived?'Keep active':'Archive bookmark'}</button><button className="text-button" disabled={pending} onClick={()=>mutate({action:'retry',version:bookmark.version})}>Queue failed processing again</button></div><p className="fine-print">Queued work runs with Process pending on the overview. Reviewed details stay protected.</p></section></div>
  </>;
}
