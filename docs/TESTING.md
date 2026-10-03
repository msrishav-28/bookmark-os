# Testing and verification

[Documentation index](../DOCUMENTATION.md)

## Commands

After `npm ci`, run:

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

`typecheck` runs strict TypeScript checking. `lint` uses the repository ESLint configuration. `test` runs Vitest. `build` compiles the production application without deploying it.

For the browser test, use installed Edge on Windows:

```powershell
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e
```

Alternatively install the Playwright-managed Chromium browser with `npx playwright install chromium`, then run `npm run test:e2e` without a channel override. Browser installation downloads a runtime; it is not part of normal application startup.

## Isolation and coverage

| Tests | Coverage |
| --- | --- |
| `tests/domain.test.ts` | Deadline boundaries, eligibility, encryption, configuration, origins and validation |
| `tests/database.test.ts` | Actual SQL, ownership, atomic saves, manual reviews, import deduplication and resumable jobs |
| `tests/api.test.ts` | Sessions, owner restriction, sign-in state, invalid requests, preferences, logout and cron protection |
| `tests/setup.test.ts` | Setup script execution and secret-value non-disclosure |
| `tests/e2e/workspace.spec.ts` | Complete browser workflow and persisted changes |

Unit/integration tests use disposable PGlite PostgreSQL with its vector extension. They do not connect to a real `DATABASE_URL`. The browser harness starts a separate Next.js development server at `localhost:3100` and simulates Neon transport, X and OpenAI. The harness blocks non-local fetch destinations outside its known provider mocks. It exercises the actual sign-in/session routes; application code has no authentication bypass.

The browser test uses consistent `localhost` URLs because Next.js normalizes loopback addresses during redirects. Its 15-second assertion timeout accommodates first-use development compilation. Keep port 3100 free. Do not point the harness at a deployed environment.

## Evidence and limits

On 3 October 2026, all 31 regression tests and the browser acceptance workflow passed. Type checks, lint and production build also passed. Desktop and mobile screenshots were inspected; the dashboard had no horizontal overflow at 390 pixels. These are dated local results, not live CI badges.

Screenshots and failure traces are written under ignored `test-results/`. Treat traces as potentially sensitive when testing with real accounts. Do not commit them. No CI workflow is supplied.

Simulations cannot verify actual X permissions, provider pricing, AI factual accuracy, hosted time limits, real database backup recovery or daily schedule execution. Complete the [live acceptance procedure](OPERATIONS.md) before release. For documentation-only changes, check links, commands and factual consistency; unnecessary application reruns add no evidence about prose.
