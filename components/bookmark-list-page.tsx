import Link from 'next/link';
import { pageUser } from '@/lib/auth';
import { listBookmarks } from '@/lib/bookmarks';
import { listSchema, statuses, type Category } from '@/lib/schema';
import { BookmarkCard } from './bookmark-card';
import { RoleBoard } from './role-board';
type Query=Record<string,string|string[]|undefined>;
export async function BookmarkListPage({title,description,category,view='active',searchParams}:{title:string;description:string;category?:Category;view?:'active'|'archive'|'review';searchParams:Promise<Query>}) {
  const user=await pageUser();
  const raw=await searchParams;
  const values=Object.fromEntries(Object.entries(raw).filter((entry):entry is [string,string]=>typeof entry[1]==='string'&&entry[1]!==''));
  const parsed=listSchema.safeParse({...values,category,view});
  if(!parsed.success) return <div className="empty-state"><h1>Those filters aren’t valid.</h1><p>Clear the filters and try again.</p><Link className="button" href={category?`/dashboard/${category}`:`/dashboard/${view}`}>Clear filters</Link></div>;
  const result=await listBookmarks(user,parsed.data);
  const path=category?`/dashboard/${category}`:`/dashboard/${view}`;
  function link(changes:Record<string,string>) { return `${path}?${new URLSearchParams({...values,...changes})}`; }
  return <><div className="page-heading compact"><div><h1>{title}</h1><p>{description}</p></div>{category==='roles'&&<div className="segmented"><Link aria-current={values.layout!=='board'?'page':undefined} href={link({layout:'list'})}>Table</Link><Link aria-current={values.layout==='board'?'page':undefined} href={link({layout:'board'})}>Board</Link></div>}</div>
    <form className="filter-bar" method="get"><label className="search-field"><span className="sr-only">Search {title}</span><input name="q" defaultValue={parsed.data.q} placeholder={`Search ${title.toLowerCase()}…`} maxLength={300}/></label>
      {values.layout&&<input type="hidden" name="layout" value={values.layout}/>}
      {category==='roles'&&<><label><span className="sr-only">Application status</span><select name="status" defaultValue={values.status||''}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label><span className="sr-only">Eligibility</span><select name="eligibility" defaultValue={values.eligibility||''}><option value="">All eligibility</option><option value="matching">Mentions {user.graduation_year}</option><option value="unknown">Eligibility unknown</option><option value="non-matching">Other graduation years</option></select></label></>}
      {category==='hackathons'&&<label><span className="sr-only">Event mode</span><select name="mode" defaultValue={values.mode||''}><option value="">All modes</option>{['online','offline','hybrid'].map(v=><option key={v}>{v}</option>)}</select></label>}
      {category==='tools'&&<label><span className="sr-only">Pricing</span><select name="pricing" defaultValue={values.pricing||''}><option value="">All pricing</option>{['free','freemium','paid','open_source','trial'].map(v=><option key={v}>{v}</option>)}</select></label>}
      {category==='resources'&&<><label><span className="sr-only">Skill level</span><select name="level" defaultValue={values.level||''}><option value="">All levels</option>{['beginner','intermediate','advanced'].map(v=><option key={v}>{v}</option>)}</select></label><label><span className="sr-only">Format</span><select name="type" defaultValue={values.type||''}><option value="">All formats</option>{['thread','article','repo','video','other'].map(v=><option key={v}>{v}</option>)}</select></label></>}
      <button className="button" type="submit">Filter</button><Link href={path} className="text-button">Reset</Link>
    </form>
    {result.items.length?category==='roles'?<RoleBoard items={result.items} timezone={user.timezone} board={values.layout==='board'}/>:<div className="bookmark-list">{result.items.map(b=><BookmarkCard key={b.id} bookmark={b} timezone={user.timezone}/>)}</div>:<div className="empty-state"><span className="empty-symbol" aria-hidden="true"/><h2>{view==='archive'?'Nothing archived.':view==='review'?'Nothing needs your attention.':'No bookmarks here yet.'}</h2><p>{parsed.data.q?'Try a different search or clear your filters.':'Import bookmarks from the overview, or adjust your filters.'}</p><Link className="button" href="/dashboard">Go to overview</Link></div>}
    <nav className="pagination" aria-label="Results pages">{result.page>1?<Link className="button" href={link({page:String(result.page-1)})}>Previous</Link>:<span/>}<span>Page {result.page} · up to 30 bookmarks</span>{result.hasMore?<Link className="button" href={link({page:String(result.page+1)})}>Next</Link>:<span/>}</nav>
  </>;
}
