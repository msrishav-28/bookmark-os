import { neon, neonConfig } from '@neondatabase/serverless';
import { env } from './env';
// A fresh timeout per database request keeps workers within their lease window.
neonConfig.fetchFunction = (input: Parameters<typeof fetch>[0], init?: RequestInit) => fetch(input, {
  ...init,
  signal: AbortSignal.any([AbortSignal.timeout(10000), ...(init?.signal ? [init.signal] : [])]),
});
export function getSql() { return neon(env().DATABASE_URL); }
