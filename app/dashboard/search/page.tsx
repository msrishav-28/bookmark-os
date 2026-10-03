import { pageUser } from '@/lib/auth';
import { SearchForm } from '@/components/search-form';
export default async function SearchPage() {const user=await pageUser();return <><div className="page-heading compact"><div><h1>Find that thing.</h1><p>Your library, in your own words.</p></div><span className="ai-tag">AI SEARCH</span></div><SearchForm timezone={user.timezone}/></>;}
