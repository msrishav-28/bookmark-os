# Testing and verification

[Documentation index](../DOCUMENTATION.md) | [Architecture](ARCHITECTURE.md) | [Release status](RELEASE_STATUS.md)

## Commands

Run the full local suite without needing live Neon, X, or AI keys:

```sh
npm audit
npm run typecheck
npm run lint
npm test
npm run build
```

Run the Playwright browser acceptance test on Windows with Microsoft Edge:

```powershell
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e
```

Or install Playwright Chromium cleanly with `npx playwright install chromium` and run `npm run test:e2e`.

## Test isolation & suite inventory

- **Database isolation:** [tests/support/database.ts](../tests/support/database.ts) loads `@electric-sql/pglite` with `@electric-sql/pglite-pgvector` in memory, runs the real [scripts/migrate.mjs](../scripts/migrate.mjs) installer against [schema.sql](../schema.sql), and resets tables cleanly—never touching a live `DATABASE_URL`.
- **Browser E2E isolation:** [tests/e2e/server.mjs](../tests/e2e/server.mjs) starts Next.js dev on `http://localhost:3100` (keep port `3100` free before running `npm run test:e2e`) with [tests/e2e/services.mjs](../tests/e2e/services.mjs) stubbing Neon HTTP SQL and external X/AI fetches while Playwright intercepts the browser redirect to X OAuth.

| Suite | Focus |
| --- | --- |
| [tests/domain.test.ts](../tests/domain.test.ts) | Deadline formatting/expiry, `eligibility` boundary parsing, AES-256-GCM encryption, env/Gemini validation, strict Zod contracts |
| [tests/database.test.ts](../tests/database.test.ts) | Actual PostgreSQL SQL execution: recategorization cleanup, `closed` role auto-archive, chronological deadlines, X `tweet.fields` + note/quote + partial page tolerance, incremental early-stop, Gemini REST JSON/embedding responses, FTS + cosine distance cutoff (`<= 0.72`), permanent delete, retry job targeting |
| [tests/api.test.ts](../tests/api.test.ts) | Session gating across all private routes, owner & X scope verification, IP + DB sign-in caps, logout fallback origins, `DELETE`, formula-safe JSON/CSV export, full sync mode, cron auth |
| [tests/setup.test.ts](../tests/setup.test.ts) | `npm run setup:check` validation for Gemini and `openai-compatible` without printing secret values |
| [tests/e2e/workspace.spec.ts](../tests/e2e/workspace.spec.ts) | Full browser flow: X sign-in, sync (`tweet.fields`), role status/board, bookmark review edit, archive/restore, `Ctrl+K` palette, URL-persisted search, quoted posts, delete, JSON/CSV export, settings, CSRF rejection, sign-out |

## Verified local evidence

Recorded on **20 December 2026** (latest run after interactive UI, Originkit hero/footer, and documentation updates):

- `npm audit`: `0` vulnerabilities.
- `npm run typecheck` (`tsc --noEmit --incremental false`): exited `0`.
- `npm run lint` (`eslint .`): exited `0`.
- `npm test` (`vitest run`): `4` files, `39/39` tests passed (`database.test.ts`: 20, `api.test.ts`: 9, `domain.test.ts`: 8, `setup.test.ts`: 2).
- `npm run build` (`next build` on Next.js 16.5.1 Turbopack): exited `0`.
- `$env:PLAYWRIGHT_CHANNEL='msedge'; npm run test:e2e`: `1/1` passed (`42.9s`), and desktop/mobile screenshots were visually inspected (`390x844` mobile had zero horizontal overflow).

Simulated acceptance tests do not verify live X Developer App credentials, live Neon network behavior, live Gemini/OpenAI quotas/accuracy, or hosted Vercel scheduling. Complete the live acceptance procedure in [Operations](OPERATIONS.md) before relying on production data.
