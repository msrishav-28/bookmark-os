# Release status and known limitations

[Documentation index](../DOCUMENTATION.md) | [Testing](TESTING.md) | [Operations](OPERATIONS.md)

Status recorded on **20 December 2026**. Local verification passed after all upgrades, interactive UI enhancements, Originkit components, and documentation updates; deploying and verifying against live cloud accounts remains an operator-controlled step.

## Verified capabilities

- Single-owner X OAuth 2.0 PKCE with granted-scope enforcement, `OWNER_X_USER_ID` lock, AES-256-GCM encrypted credentials, SHA-256 hashed sessions/states, per-IP sign-in throttling, and strict CSP/HSTS headers.
- Incremental early-stop and full X sync (`tweet.fields`, `note_tweet`, `referenced_tweets` quoted posts, partial-page `errors[]` tolerance, 5 MiB streamed response caps).
- Pluggable AI classification and 1536-dim embeddings (`gemini`, `openai`, `openai-compatible`) in 5-item micro-batches with atomic SQL lease fencing and a 30-day `ai_cache`.
- Category-isolated `bookmark_details` view, atomic CTE cleanup on recategorization, `closed` role auto-archive, chronological deadlines, and hybrid PostgreSQL `tsvector` + `pgvector` search.
- Dark workspace UI (`DESIGN (8).md` palette), Originkit WebGL homepage keycap (`⌘K`) & footer arc, Bento overview cards, pointer-spotlight cards, sliding coral navigation, drag-and-drop Role Board, `Cmd+K` / `Ctrl+K` command palette, unsaved-edit warning, permanent delete, and formula-safe JSON/CSV library export.
- Local verification (`npm audit` 0 vulnerabilities, `typecheck`, `lint`, `39/39` Vitest tests, Next.js 16.5.1 build, and Edge E2E test) passed.

## Pre-launch live gates (operator action required)

| Gate | Requirement before production use |
| --- | --- |
| Node runtime alignment | Run Vercel / CI on Node `22` or `24` (`>=22.0.0 <25`; local verification ran on Node `26`) |
| Hosting env configuration | Configure `.env.local` / Vercel env vars and pass `npm run setup:check` |
| Fresh database install | Approve target Neon database and run `npm run db:migrate` once |
| Live X + AI verification | Complete real-account sync, accuracy check, and hybrid search checks |
| Scheduled automation | Set `BACKGROUND_ENABLED=true` only after live verification passes |
| Recovery readiness | Back up `TOKEN_ENCRYPTION_KEY` separately and test Neon restore into a clean branch |

## Known product boundaries

BookmarkOS is strictly single-owner (no multi-user login, teams, or email digests). Historical bookmark availability depends on what X's Bookmarks API returns. Image/video pixels are not analyzed by vision AI in v1 (only post text, note text, and quoted post text). Provider requests are not exactly-once across sudden worker crashes—set provider spending caps.
