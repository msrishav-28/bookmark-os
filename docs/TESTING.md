# Testing and verification

[Documentation index](../DOCUMENTATION.md)

## Commands

After `npm ci`, run:

```sh
npm audit
npm run typecheck
npm run lint
npm test
npm run build
```

For the isolated browser acceptance test on Windows with Microsoft Edge:

```powershell
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e
```

Or install Playwright Chromium with `npx playwright install chromium` and run `npm run test:e2e`.

## Isolation and coverage

| Tests | Coverage |
| --- | --- |
| `tests/domain.test.ts` | Deadlines, timestamp display, `eligibility` edge cases, AES-GCM encryption, env/Gemini config, origins, Zod schemas |
| `tests/database.test.ts` | Actual PostgreSQL SQL, recategorization cleanup, `closed` role auto-archive, chronological deadlines, X `tweet.fields`/note/quote/partial-page handling, incremental early-stop, Gemini REST adapter, hybrid FTS + cosine cutoff search, permanent delete |
| `tests/api.test.ts` | Sessions, owner/scope checks, IP + DB OAuth caps, logout Origin/Referer fallback, `DELETE`, JSON/CSV formula-safe export, full sync mode, cron protection |
| `tests/setup.test.ts` | Setup checker for Gemini and `openai-compatible` validation without revealing secrets |
| `tests/e2e/workspace.spec.ts` | Full browser workflow: sign-in, `tweet.fields` validation, import, role status/board, editor review, archive/restore, `Ctrl+K` command palette, URL-persisted search, quoted-post display, delete, export, preferences, CSRF rejection, sign-out |

Unit/integration tests use disposable PGlite (`@electric-sql/pglite` + `@electric-sql/pglite-pgvector`) and never touch a real `DATABASE_URL`. The browser harness runs an isolated Next.js dev server at `localhost:3100` (`tests/e2e/server.mjs`) simulating Neon transport, X (`tweet.fields` contract enforced), and OpenAI. Keep port `3100` free when running `npm run test:e2e`.

## Evidence and limits

On 15 December 2026:
- `npm audit`: `0` vulnerabilities across 400 packages.
- `npm run typecheck`: passed.
- `npm run lint`: passed (`0` errors, `0` warnings).
- `npm test`: `4` test files, `39/39` tests passed.
- `npm run build`: Next.js 16.5.1 production build passed.
- `$env:PLAYWRIGHT_CHANNEL='msedge'; npm run test:e2e`: `1/1` passed, and desktop/mobile screenshots were visually inspected (`390x844` mobile had zero horizontal overflow).

Simulations do not prove live X permissions, live Neon installation, Gemini/OpenAI live billing/accuracy, or hosted Vercel scheduling. Complete [live acceptance](OPERATIONS.md) before production use.
