import { z } from 'zod';

const optionalNonEmpty = z.string().trim().min(1).optional();

const configuration = z.object({
  DATABASE_URL: z.string().url(),
  APP_URL: z.string().url(),
  X_CLIENT_ID: z.string().min(1),
  X_CLIENT_SECRET: z.string().min(1),
  X_CALLBACK_URL: z.string().url(),
  OWNER_X_USER_ID: z.string().regex(/^\d+$/),
  TOKEN_ENCRYPTION_KEY: z.string().regex(/^[a-fA-F0-9]{64}$/),
  LLM_PROVIDER: z.enum(['gemini', 'openai', 'openai-compatible']).default('openai'),
  LLM_API_KEY: z.string().min(1),
  LLM_BASE_URL: z.string().url().optional(),
  LLM_CLASSIFICATION_MODEL: optionalNonEmpty,
  LLM_EMBEDDING_MODEL: optionalNonEmpty,
  LLM_EMBEDDINGS_ENABLED: z.enum(['true', 'false']).default('true'),
  CRON_SECRET: z.string().min(32),
  BACKGROUND_ENABLED: z.enum(['true', 'false']).default('false'),
});

export function env() {
  const normalized = {
    ...process.env,
    LLM_BASE_URL: process.env.LLM_BASE_URL?.trim() || undefined,
    LLM_CLASSIFICATION_MODEL: process.env.LLM_CLASSIFICATION_MODEL?.trim() || undefined,
    LLM_EMBEDDING_MODEL: process.env.LLM_EMBEDDING_MODEL?.trim() || undefined,
  };
  const result = configuration.safeParse(normalized);
  if (!result.success) throw new Error('Server configuration is incomplete. Run npm run setup:check.');
  const settings = result.data;
  const app = new URL(settings.APP_URL);
  if (new URL(settings.X_CALLBACK_URL).href !== new URL('/auth/callback', app).href) {
    throw new Error('X_CALLBACK_URL must match APP_URL followed by /auth/callback.');
  }
  if (process.env.NODE_ENV === 'production' && app.protocol !== 'https:') {
    throw new Error('Production APP_URL must use HTTPS.');
  }
  if (settings.LLM_PROVIDER === 'openai-compatible') {
    if (!settings.LLM_BASE_URL) {
      throw new Error('LLM_BASE_URL is required when LLM_PROVIDER=openai-compatible.');
    }
    const base = new URL(settings.LLM_BASE_URL);
    if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) {
      throw new Error('LLM_BASE_URL must use http or https without embedded credentials.');
    }
  }
  return settings;
}

export function isConfigured() {
  try { env(); return true; } catch { return false; }
}
