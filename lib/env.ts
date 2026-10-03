import { z } from 'zod';

const configuration = z.object({
  DATABASE_URL: z.string().url(), APP_URL: z.string().url(),
  X_CLIENT_ID: z.string().min(1), X_CLIENT_SECRET: z.string().min(1), X_CALLBACK_URL: z.string().url(),
  OWNER_X_USER_ID: z.string().regex(/^\d+$/), TOKEN_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/),
  LLM_API_KEY: z.string().min(1), CRON_SECRET: z.string().min(32),
  BACKGROUND_ENABLED: z.enum(['true', 'false']).default('false'),
});
export function env() {
  const result = configuration.safeParse(process.env);
  if (!result.success) throw new Error('Server configuration is incomplete. Run npm run setup:check.');
  const settings = result.data;
  const app = new URL(settings.APP_URL);
  if (new URL(settings.X_CALLBACK_URL).href !== new URL('/auth/callback', app).href) throw new Error('X_CALLBACK_URL must match APP_URL followed by /auth/callback.');
  if (process.env.NODE_ENV === 'production' && app.protocol !== 'https:') throw new Error('Production APP_URL must use HTTPS.');
  return settings;
}
export function isConfigured() {
  try { env(); return true; } catch { return false; }
}
