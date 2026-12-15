# Release status and known limitations

[Documentation index](../DOCUMENTATION.md)

Status recorded on **15 December 2026**. Local verification is complete; live external-service deployment remains an operator-approved step.

## Implemented and locally verified

- Single-owner X OAuth 2.0 PKCE with scope verification, AES-256-GCM credential encryption, hashed sessions/states, per-IP sign-in throttling, and tightened CSP/HSTS headers.
- Incremental and full X sync (`tweet.fields`, `note_tweet`, `referenced_tweets` quoted posts, partial-page error skipping, 5 MiB response caps).
- Pluggable AI classification & 1536-dim embeddings (Google Gemini, OpenAI, and OpenAI-compatible endpoints) with 5-item micro-batches, lease fencing, and 30-day `ai_cache`.
- Category-scoped `bookmark_details` view, stale subtype cleanup on recategorization, `closed` role auto-archiving, chronological deadlines, and hybrid PostgreSQL `tsvector` + `pgvector` search.
- `DESIGN (8).md` Raycast dark interface, `Cmd/Ctrl+K` command palette, unsaved-edit protection, permanent bookmark delete, and formula-safe JSON/CSV library export.
- `0` `npm audit` vulnerabilities, Next.js 16.5.1 build, lint, strict type checks, 39 automated Vitest tests, and the full Edge browser acceptance test passed.

## Pre-launch live gates (operator action required)

| Outstanding item | Completion evidence required |
| --- | --- |
| Runtime version alignment | Deploy/CI on Node 22 or 24 (`>=22.0.0 <25`; local verification ran on Node 26) |
| Real service configuration | `.env.local` / hosting env vars validated via `npm run setup:check` |
| Fresh database installation | Approved Neon database + `npm run db:migrate` version-1 install |
| Live X and AI acceptance | Real account sync, extraction accuracy check, and search verification |
| Hosted daily processing | Approved Vercel deployment (`BACKGROUND_ENABLED=true`) and observed scheduled run |
| Recovery readiness | Protected `TOKEN_ENCRYPTION_KEY` backup and separate-database restore drill |

## Product limits

BookmarkOS is intentionally built for one X account owner (no multi-tenant admin, team sharing, or email digest). X controls which historical bookmarks its API exposes. AI extraction can still misclassify content despite schema checks, and image OCR/vision is not sent to AI in v1. Crash-interrupted AI calls can repeat; configure spending caps in your AI provider dashboard.
