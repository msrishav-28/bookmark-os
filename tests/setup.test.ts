import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

it('runs the setup checker on Gemini configuration without revealing credentials', () => {
  const secret = 'fixture-private-value';
  const result = spawnSync(process.execPath, [resolve('scripts/setup-check.mjs')], {
    cwd: resolve('tests'),
    encoding: 'utf8',
    env: {
      ...process.env,
      DATABASE_URL: 'postgresql://fixture:fixture@invalid.example/test',
      APP_URL: 'http://localhost:3000',
      X_CALLBACK_URL: 'http://localhost:3000/auth/callback',
      X_CLIENT_ID: 'fixture',
      X_CLIENT_SECRET: secret,
      OWNER_X_USER_ID: '123',
      TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
      LLM_PROVIDER: 'gemini',
      LLM_API_KEY: secret,
      CRON_SECRET: 'b'.repeat(32),
    },
    timeout: 10000,
  });
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('No credentials were displayed');
  expect(result.stdout + result.stderr).not.toContain(secret);
});

it('fails setup checker cleanly when openai-compatible lacks LLM_BASE_URL', () => {
  const result = spawnSync(process.execPath, [resolve('scripts/setup-check.mjs')], {
    cwd: resolve('tests'),
    encoding: 'utf8',
    env: {
      ...process.env,
      DATABASE_URL: 'postgresql://fixture:fixture@invalid.example/test',
      APP_URL: 'http://localhost:3000',
      X_CALLBACK_URL: 'http://localhost:3000/auth/callback',
      X_CLIENT_ID: 'fixture',
      X_CLIENT_SECRET: 'fixture',
      OWNER_X_USER_ID: '123',
      TOKEN_ENCRYPTION_KEY: 'a'.repeat(64),
      LLM_PROVIDER: 'openai-compatible',
      LLM_BASE_URL: '',
      LLM_API_KEY: 'fixture',
      CRON_SECRET: 'b'.repeat(32),
    },
    timeout: 10000,
  });
  expect(result.status).toBe(1);
  expect(result.stderr).toContain('LLM_BASE_URL is required');
});
