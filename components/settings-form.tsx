'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { User } from '@/lib/schema';

export function SettingsForm({ user }: { user: User }) {
  const [pending, setPending] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSuccess(false);
    setError('');
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          graduation_year: Number(form.get('year')),
          timezone: form.get('timezone'),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Settings could not be saved.');
      }
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Settings could not be saved.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={save}>
      <label>
        Graduation year
        <input
          type="number"
          name="year"
          min={2000}
          max={2100}
          defaultValue={user.graduation_year}
          required
          disabled={pending}
        />
      </label>
      <p className="fine-print">Highlights explicit graduation-year mentions. Always check the full eligibility requirements.</p>
      <label>
        Display timezone
        <input
          name="timezone"
          list="timezones"
          defaultValue={user.timezone}
          required
          maxLength={100}
          disabled={pending}
        />
        <datalist id="timezones">
          {['Asia/Kolkata', 'UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Singapore', 'Australia/Sydney']
            .map(zone => <option key={zone} value={zone} />)}
        </datalist>
      </label>
      <p className="fine-print">Use a timezone such as Asia/Kolkata. Date-only deadlines remain on their stated calendar date.</p>
      <button className="button primary" disabled={pending}>
        {pending ? 'Saving…' : 'Save preferences'}
      </button>
      {success && <p role="status">Preferences saved.</p>}
      {error && <div role="alert" className="notice">{error}</div>}
    </form>
  );
}
