import type { Bookmark } from './schema';

export function formatDate(value: string | null, timezone = 'Asia/Kolkata') {
  if (!value) return 'Not specified';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (dateOnly) {
    return new Intl.DateTimeFormat('en', {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }).format(new Date(value));
  }
  const hasExplicitTime = /T\d{2}:\d{2}/.test(value);
  return new Intl.DateTimeFormat('en', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(hasExplicitTime ? { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' } : {}),
    timeZone: timezone,
  }).format(new Date(value));
}

export function localDate(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key)?.value).join('-');
}

export function isExpired(deadline: string | null, timezone: string, now = new Date()) {
  if (!deadline) return false;
  return deadline.length === 10 ? deadline < localDate(now, timezone) : new Date(deadline).getTime() < now.getTime();
}

export function eligibility(value: string | null, year: number): 'matching' | 'non-matching' | 'unknown' {
  if (!value) return 'unknown';
  // Ranges, open-ended qualifiers, and exclusions require human judgment rather than guessing.
  if (/\b(?:except|excluding|not|before|after|through|between|onwards)\b|\bor\s+later\b|\d\s*[-–/]\s*\d|\b20\d{2}\s*\+|['’]\d{2}\s*\+/i.test(value)) {
    return 'unknown';
  }
  const fourDigitYears = value.match(/\b(?:20\d{2}|2100)\b/g) || [];
  const shortYears = Array.from(value.matchAll(/(?:^|[\s(])['’](\d{2})\b/g)).map(m => `20${m[1]}`);
  const years = [...fourDigitYears, ...shortYears];
  if (!years.length) return 'unknown';
  return years.includes(String(year)) ? 'matching' : 'non-matching';
}

export function bookmarkTitle(b: Bookmark) {
  if (b.category === 'roles') return b.roles?.title || b.roles?.company || 'Role';
  if (b.category === 'hackathons') return b.hackathons?.event_name || 'Hackathon';
  if (b.category === 'tools') return b.tools?.name || 'Tool';
  return b.text.slice(0, 100) || b.quoted_text?.slice(0, 100) || 'Saved post';
}

export function bookmarkDeadline(b: Bookmark) {
  return b.category === 'roles' ? b.roles?.deadline ?? null : b.category === 'hackathons' ? b.hackathons?.reg_deadline ?? null : null;
}
