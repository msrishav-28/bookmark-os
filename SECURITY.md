# Security and privacy

[Documentation index](DOCUMENTATION.md) | [API reference](docs/API.md)

## Security model

BookmarkOS admits only the single numeric X account defined in `OWNER_X_USER_ID`. Sign-in uses OAuth 2.0 with S256 PKCE, single-use database state, per-IP start throttling (6 starts/min), a 20-slot global `oauth_states` cap, and verified scope checks (`tweet.read`, `users.read`, `bookmark.read`, `offline.access`). Session cookies are HTTP-only, `SameSite=Lax`, and `Secure` in production, expiring after 30 days. [proxy.ts](proxy.ts) provides an early redirect, while every server page and API route independently verifies the session against PostgreSQL.

X OAuth tokens and PKCE verifiers are encrypted with AES-256-GCM (`TOKEN_ENCRYPTION_KEY`). Session tokens and OAuth state tokens are SHA-256 hashed in PostgreSQL. Mutations enforce exact `APP_URL` `Origin` checks (logout also permits same-origin `Referer` or `Sec-Fetch-Site: same-origin` fallback), JSON bodies cap at 32 KiB streaming, upstream provider responses cap at 5 MiB streaming, all inputs/outputs pass strict Zod schemas, SQL queries are parameterized, and CSV exports neutralize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, tab, CR). [next.config.ts](next.config.ts) sends strict Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy`, and production HSTS headers.

## Information handled

PostgreSQL stores your X account identifier and handle, encrypted X credentials, bookmark payloads/text, quoted posts, media URLs, extracted metadata, full-text and semantic vectors, preferences, job history, and session hashes. When classifying and embedding, post text and quoted post text are sent to your configured `LLM_PROVIDER` (`gemini`, `openai`, or `openai-compatible`). Review your provider's retention and training terms (such as Google AI Studio free tier vs. paid billing) before running live data.

Bookmark text and AI output are handled as untrusted strings. Structured server logs record event names, status codes, and random `requestId` / `jobId` values—never tokens, API keys, `DATABASE_URL`, or raw bookmark content.

## Operator obligations

- Keep `.env.local` and hosting secrets private; never prefix secrets with `NEXT_PUBLIC_`.
- Store a separate backup of `TOKEN_ENCRYPTION_KEY` away from database snapshots.
- Restrict database and hosting dashboard access and enforce HTTPS `APP_URL` in production.
- Run `npm audit` routinely before releases.

## Reporting a concern

Report security vulnerabilities privately to the repository maintainer or via GitHub Private Vulnerability Reporting if enabled. Never include live credentials, OAuth tokens, or personal bookmark data in public issues.
