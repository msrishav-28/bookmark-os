import nextEnv from '@next/env';

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const required = [
  'DATABASE_URL',
  'APP_URL',
  'X_CLIENT_ID',
  'X_CLIENT_SECRET',
  'X_CALLBACK_URL',
  'OWNER_X_USER_ID',
  'TOKEN_ENCRYPTION_KEY',
  'LLM_API_KEY',
  'CRON_SECRET',
];

let valid = true;
for (const name of required) {
  const value = process.env[name];
  const ok = !!value && !value.startsWith('your_');
  console.log(`${name}: ${ok ? 'present' : 'missing'}`);
  if (!ok) valid = false;
}

const provider = process.env.LLM_PROVIDER || 'openai';
if (!['gemini', 'openai', 'openai-compatible'].includes(provider)) {
  console.error('LLM_PROVIDER must be gemini, openai, or openai-compatible.');
  valid = false;
}
if (provider === 'openai-compatible') {
  const base = process.env.LLM_BASE_URL?.trim();
  if (!base) {
    console.error('LLM_BASE_URL is required when LLM_PROVIDER=openai-compatible.');
    valid = false;
  } else {
    try {
      const parsed = new URL(base);
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
        console.error('LLM_BASE_URL must use http or https without embedded credentials.');
        valid = false;
      }
    } catch {
      console.error('LLM_BASE_URL is not a valid URL.');
      valid = false;
    }
  }
}
if (process.env.TOKEN_ENCRYPTION_KEY && !/^[a-fA-F0-9]{64}$/.test(process.env.TOKEN_ENCRYPTION_KEY)) {
  console.error('Encryption key must contain 64 hexadecimal characters.');
  valid = false;
}
if (process.env.OWNER_X_USER_ID && !/^\d+$/.test(process.env.OWNER_X_USER_ID)) {
  console.error('Owner account ID must contain digits only.');
  valid = false;
}
if (process.env.CRON_SECRET && process.env.CRON_SECRET.length < 32) {
  console.error('Scheduling secret must have at least 32 characters.');
  valid = false;
}
if (process.env.LLM_EMBEDDINGS_ENABLED && !['true', 'false'].includes(process.env.LLM_EMBEDDINGS_ENABLED)) {
  console.error('LLM_EMBEDDINGS_ENABLED must be true or false.');
  valid = false;
}
if (process.env.BACKGROUND_ENABLED && !['true', 'false'].includes(process.env.BACKGROUND_ENABLED)) {
  console.error('BACKGROUND_ENABLED must be true or false.');
  valid = false;
}
try {
  const app = new URL(process.env.APP_URL || '');
  if (process.env.NODE_ENV === 'production' && app.protocol !== 'https:') {
    console.error('Production APP_URL must use HTTPS.');
    valid = false;
  }
  if (new URL('/auth/callback', app).href !== process.env.X_CALLBACK_URL) {
    console.error('Callback must match APP_URL + /auth/callback.');
    valid = false;
  }
} catch {
  console.error('Application URL is not configured correctly.');
  valid = false;
}
console.log('No credentials were displayed. This check does not contact any service.');
process.exitCode = valid ? 0 : 1;
