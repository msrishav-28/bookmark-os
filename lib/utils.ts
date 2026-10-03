import type { Bookmark } from './schema';
export function formatDate(value: string | null, timezone = 'Asia/Kolkata') {
  if (!value) return 'Not specified';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: dateOnly ? 'UTC' : timezone }).format(new Date(value));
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
  const years = value.match(/\b20\d{2}\b/g);
  if (!years) return 'unknown';
  // Ranges and exclusions need human interpretation, not an eligibility guarantee.
  if (/except|excluding|not|before|after|through|between|\d\s*[-–/]\s*\d|onwards/i.test(value)) return 'unknown';
  return years.includes(String(year)) ? 'matching' : 'non-matching';
}
export function bookmarkTitle(b: Bookmark) {
  if (b.category === 'roles') return b.roles?.title || b.roles?.company || 'Role';
  if (b.category === 'hackathons') return b.hackathons?.event_name || 'Hackathon';
  if (b.category === 'tools') return b.tools?.name || 'Tool';
  return b.text.slice(0, 100) || 'Saved post';
}
export function bookmarkDeadline(b: Bookmark) {
  return b.category === 'roles' ? b.roles?.deadline ?? null : b.category === 'hackathons' ? b.hackathons?.reg_deadline ?? null : null;
}
