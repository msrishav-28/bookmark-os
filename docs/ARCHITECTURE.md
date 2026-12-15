# Architecture

[Documentation index](../DOCUMENTATION.md)

## System map

BookmarkOS has one customer-facing Next.js 16 application and server routes in the same project. Neon PostgreSQL stores records, full-text vectors (`tsvector`), semantic vectors (`pgvector`), and job state. X supplies bookmarks and account authorization; a pluggable AI adapter (`gemini`, `openai`, or `openai-compatible`) provides structured classification and embeddings. Scheduled processing is configured for Vercel (`vercel.json`), with no hosted resources implied.

```mermaid
flowchart LR
  Browser[Owner browser] --> Proxy[proxy.ts]
  Proxy --> App[Next.js pages and routes]
  App --> DB[(Neon PostgreSQL + pgvector + tsvector)]
  App --> X[X OAuth2 and bookmarks]
  App --> AI[Pluggable AI: Gemini / OpenAI / Compatible]
  Cron[Authenticated daily scheduler] --> App
```

## Responsibilities

| Area | Responsibility |
| --- | --- |
| `proxy.ts`, `next.config.ts` | Early session redirect, `Cache-Control`, CSP and security headers |
| `app/dashboard` | Authenticated server pages and collection/detail/search/settings views |
| `app/api`, `app/auth` | HTTP boundaries, sign-in, callback, export, delete and cron handling |
| `components` | Forms, `Cmd/Ctrl+K` command palette, navigation, job controls and role board |
| `lib/auth.ts`, `lib/security.ts` | Request-cached verified sessions, owner restriction, AES-256-GCM encryption and hashes |
| `lib/schema.ts`, `lib/http.ts` | Shared Zod validation, bounded JSON input, safe errors and rate limits |
| `lib/bookmarks.ts` | Owner-scoped reads, filtering, atomic CTE category saves, hybrid search, delete and export |
| `lib/jobs.ts` | Incremental/full sync checkpoints, 5-item micro-batches, retries and leased workers |
| `lib/x-api.ts`, `lib/llm.ts` | Provider boundaries, 5 MiB streamed response caps, X scope checks and AI cache |
| `schema.sql`, `scripts/migrate.mjs` | Fresh database baseline and advisory-locked checksum installer |

## Request and processing flow

Sign-in uses S256 PKCE and single-use database state with per-IP start throttling. The callback verifies granted X scopes (`tweet.read`, `users.read`, `bookmark.read`, `offline.access`) and matches the returned X identity against `OWNER_X_USER_ID` before storing encrypted credentials or issuing a session. Pages and APIs verify the session in PostgreSQL; `proxy.ts` only provides an early redirect.

```mermaid
sequenceDiagram
  participant UI as Dashboard UI
  participant API as /api/sync & /api/jobs
  participant DB as PostgreSQL
  participant X as X API v2
  participant AI as Gemini / OpenAI

  UI->>API: POST /api/sync (incremental or full)
  API->>DB: Acquire 180s processing_lease
  API->>X: GET /2/users/:id/bookmarks (tweet.fields, note_tweet, referenced_tweets)
  X-->>API: Valid posts + optional partial errors[]
  API->>DB: Upsert bookmarks, increment skipped, stop early if unchanged
  UI->>API: POST /api/jobs (continue)
  API->>AI: Classify up to 5 items (strict JSON schema + 30d ai_cache)
  AI-->>API: Validated category + extracted fields
  API->>DB: Atomic CTE write + clear stale subtype rows
  API->>AI: Embed up to 5 items (1536-dim vector)
  API->>DB: Upsert embeddings & mark complete
```

Starting an import creates or reuses an active (`pending`, `running`, `waiting`) job; a previous `failed` job no longer blocks starting a fresh sync or classify run. Each worker acquires an expiring 180-second lease and re-checks lease ownership before writing. Incremental sync stops early after the initial full sync once a page contains only unchanged bookmarks; **Full re-sync** walks all pages. Classification validates output with Zod, clears stale rows from other category tables atomically, and routes confidence below `0.7` (or empty category payloads) to `unsorted`.

## Deliberate boundaries

There is no separate queue service, worker deployment, ORM, email service or public multi-user API. Exact cosine-distance vector search is used alongside built-in PostgreSQL `tsvector` full-text search; there is no approximate vector index. Collection pages are bounded to 30 items. Provider calls can repeat after a crash between a provider response and its local save; exactly-once billing is not guaranteed.

See [data model](DATA_MODEL.md), [API](API.md), [security](../SECURITY.md) and [operations](OPERATIONS.md) for detailed boundaries.
