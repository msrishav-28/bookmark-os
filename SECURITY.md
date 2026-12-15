# Security and privacy

## Security model

BookmarkOS admits only the numeric X account configured in `OWNER_X_USER_ID`. Sign-in uses OAuth 2.0 with S256 PKCE, single-use database state, per-IP start throttling (6 starts/min), a 20-slot global state cap, and explicit verification of granted X scopes (`tweet.read`, `users.read`, `bookmark.read`, `offline.access`). Session cookies are HTTP-only, `SameSite=Lax`, and `Secure` in production, expiring after 30 days. `proxy.ts` provides an early cookie redirect, while every private server page and API verifies the session and owner in PostgreSQL.

X tokens and PKCE verifiers use AES-256-GCM encryption (`TOKEN_ENCRYPTION_KEY`). Session tokens and OAuth state values are SHA-256 hashed in storage. Browser mutations enforce same-origin checks, JSON bodies are capped at 32 KiB, external provider responses are capped at 5 MiB while streaming, inputs/outputs pass strict Zod schemas, SQL queries are parameterized, and CSV exports neutralize spreadsheet formula prefixes. `next.config.ts` sets strict Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy`, and production HSTS headers.

## Information handled

PostgreSQL stores the account identifier and handle, encrypted X credentials, bookmark text, quoted posts, media URLs, AI-derived details, search vectors, preferences, job state, and session records. Classification and embedding send bookmark text (and quoted text) to the configured `LLM_PROVIDER` (`gemini`, `openai`, or `openai-compatible`). Review your chosen provider's data-retention terms before enabling live processing (for example, Google AI Studio's free tier vs. paid billing terms).

Bookmark text and AI responses are treated as untrusted data. Logs record safe event codes and UUID `requestId` / `jobId` values—never tokens, secrets, database URLs, or bookmark text.

## Operator obligations

- Keep `.env.local` and hosting environment variables private; never expose secrets via `NEXT_PUBLIC_`.
- Back up `TOKEN_ENCRYPTION_KEY` separately from Neon backups.
- Restrict database and hosting dashboard access and serve production strictly over HTTPS.
- Run `npm audit` before releases and keep dependencies patched.

## Reporting a concern

Contact the repository owner through a private channel or GitHub Private Vulnerability Reporting if enabled. Do not post credentials, tokens, or personal bookmark payloads in public issues.
