import { describe, it, expect, vi } from 'vitest';
import { isExpired, eligibility, localDate, formatDate } from '@/lib/utils';
import { safeUrl, deadlineSchema, settingsSchema, classificationSchema } from '@/lib/schema';
import { encrypt, decrypt, secretEqual, hash } from '@/lib/security';
import { env } from '@/lib/env';
import { assertOrigin, body } from '@/lib/http';
import { z } from 'zod';

const settings = {
  DATABASE_URL: 'postgresql://test:test@localhost/test',
  APP_URL: 'http://localhost:3000',
  X_CLIENT_ID: 'test',
  X_CLIENT_SECRET: 'test',
  X_CALLBACK_URL: 'http://localhost:3000/auth/callback',
  OWNER_X_USER_ID: '123',
  TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
  LLM_API_KEY: 'test',
  CRON_SECRET: 'b'.repeat(32),
};
for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);

describe('deadlines and eligibility', () => {
  it('does not expire a date-only deadline at the start of its day', () => {
    expect(isExpired('2026-09-30', 'Asia/Kolkata', new Date('2026-09-30T18:29:59Z'))).toBe(false);
    expect(isExpired('2026-09-30', 'Asia/Kolkata', new Date('2026-09-30T18:30:00Z'))).toBe(true);
  });

  it('compares exact instants, preserves date-only display, and includes clock time for timestamp deadlines', () => {
    expect(isExpired('2026-09-30T10:00:00Z', 'UTC', new Date('2026-09-30T10:00:01Z'))).toBe(true);
    expect(localDate(new Date('2026-09-29T23:30:00Z'), 'Asia/Kolkata')).toBe('2026-09-30');
    expect(formatDate('2026-09-30', 'America/Los_Angeles')).toContain('30');
    expect(formatDate('2026-09-30T10:00:00Z', 'Asia/Kolkata')).toMatch(/15:30|03:30/);
    expect(isExpired(null, 'UTC')).toBe(false);
  });

  it('handles shorthand years, 2100, substrings, and open-ended ranges conservatively', () => {
    expect(eligibility('2027 graduates', 2027)).toBe('matching');
    expect(eligibility("Batch of '27", 2027)).toBe('matching');
    expect(eligibility('Class of 2100', 2100)).toBe('matching');
    expect(eligibility('Notable opportunity for 2027 grads', 2027)).toBe('matching');
    expect(eligibility('2026 graduates', 2027)).toBe('non-matching');
    for (const value of ['Students', 'Except 2027', '2026–2028 graduates', '2027+', '2027 or later', null]) {
      expect(eligibility(value, 2027)).toBe('unknown');
    }
  });
});

describe('security and validation boundaries', () => {
  it('encrypts with random nonces and authenticates stored credentials', () => {
    const encrypted = encrypt('test-access-token');
    expect(encrypted).not.toContain('test-access-token');
    expect(decrypt(encrypted)).toBe('test-access-token');
    expect(encrypt('test-access-token')).not.toBe(encrypted);
    const chunks = encrypted.split('.');
    chunks[2] = Buffer.alloc(16).toString('base64url');
    expect(() => decrypt(chunks.join('.'))).toThrow();
    expect(() => decrypt('plaintext')).toThrow();
    expect(secretEqual('one', 'two')).toBe(false);
    expect(secretEqual('same', 'same')).toBe(true);
    expect(hash('value')).toHaveLength(64);
  });

  it('rejects missing owner configuration, incorrect callbacks, and invalid compatible LLM URLs', () => {
    vi.stubEnv('OWNER_X_USER_ID', '');
    expect(() => env()).toThrow();
    vi.stubEnv('OWNER_X_USER_ID', '123');
    vi.stubEnv('X_CALLBACK_URL', 'http://localhost:8080/callback');
    expect(() => env()).toThrow();
    vi.stubEnv('X_CALLBACK_URL', settings.X_CALLBACK_URL);

    vi.stubEnv('LLM_PROVIDER', 'gemini');
    expect(env().LLM_PROVIDER).toBe('gemini');
    vi.stubEnv('LLM_PROVIDER', 'openai-compatible');
    vi.stubEnv('LLM_BASE_URL', '');
    expect(() => env()).toThrow();
    vi.stubEnv('LLM_BASE_URL', 'https://openrouter.ai/api/v1');
    expect(env().LLM_BASE_URL).toBe('https://openrouter.ai/api/v1');
    vi.stubEnv('LLM_PROVIDER', 'openai');
    vi.stubEnv('LLM_BASE_URL', '');
  });

  it('blocks cross-site writes and unsafe links', () => {
    expect(() => assertOrigin(new Request('http://localhost:3000/api/sync', { method: 'POST', headers: { origin: 'https://evil.example' } }))).toThrow();
    expect(() => assertOrigin(new Request('http://localhost:3000/api/sync', { method: 'POST', headers: { origin: 'http://localhost:3000' } }))).not.toThrow();
    for (const value of ['javascript:alert(1)', 'data:text/html,hi', 'https://user:pass@example.com']) {
      expect(safeUrl.safeParse(value).success).toBe(false);
    }
    expect(safeUrl.safeParse('https://example.com/jobs').success).toBe(true);
  });

  it('rejects invalid dates, timezones, and empty organized category payloads', () => {
    expect(deadlineSchema.safeParse('2026-02-30').success).toBe(false);
    expect(deadlineSchema.safeParse('2026-09-30T12:00:00').success).toBe(false);
    expect(settingsSchema.safeParse({ graduation_year: 2027, timezone: 'Not/AZone' }).success).toBe(false);
    expect(classificationSchema.safeParse({
      category: 'tools',
      confidence: 0.9,
      roles: null,
      hackathons: null,
      tools: { name: null, pricing_model: null, url: null, one_line_desc: null },
      resources: null,
    }).success).toBe(false);
  });

  it('bounds and validates JSON bodies', async () => {
    const request = (text: string) => new Request('http://localhost:3000', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: text });
    await expect(body(request('bad'), z.object({}))).rejects.toThrow('not valid JSON');
    await expect(body(request(JSON.stringify({ value: 'x'.repeat(40000) })), z.object({ value: z.string() }))).rejects.toThrow('too large');
    await expect(body(request('{"value":1}'), z.object({ value: z.number() }))).resolves.toEqual({ value: 1 });
  });
});
