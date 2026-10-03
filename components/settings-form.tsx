'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { User } from '@/lib/schema';
export function SettingsForm({user}:{user:User}) {
  const [pending,setPending]=useState(false);const [message,setMessage]=useState('');const router=useRouter();
  async function save(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setPending(true);setMessage('');const form=new FormData(event.currentTarget);
    try {
      const response=await fetch('/api/settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({graduation_year:Number(form.get('year')),timezone:form.get('timezone')})});
      const data=await response.json();if(!response.ok) throw new Error(data.error||'Settings could not be saved.');
      setMessage('Preferences saved.');router.refresh();
    } catch(e) {setMessage(e instanceof Error?e.message:'Settings could not be saved.');} finally {setPending(false);}
  }
  return <form className="settings-form" onSubmit={save}><label>Graduation year<input type="number" name="year" min={2000} max={2100} defaultValue={user.graduation_year} required/></label><p className="fine-print">Highlights explicit graduation-year mentions. Always check the full eligibility requirements.</p><label>Display timezone<input name="timezone" list="timezones" defaultValue={user.timezone} required maxLength={100}/><datalist id="timezones">{['Asia/Kolkata','UTC','America/New_York','America/Los_Angeles','Europe/London','Asia/Singapore','Australia/Sydney'].map(zone=><option key={zone} value={zone}/>)}</datalist></label><p className="fine-print">Use a timezone such as Asia/Kolkata. Date-only deadlines remain on their stated calendar date.</p><button className="button primary" disabled={pending}>{pending?'Saving…':'Save preferences'}</button><p role="status">{message}</p></form>;
}
