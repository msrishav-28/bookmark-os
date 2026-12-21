# Architecture

[Documentation index](../DOCUMENTATION.md) | [Data model](DATA_MODEL.md) | [API reference](API.md)

## System topology

BookmarkOS runs as a single Next.js 16 App Router application backed by Neon PostgreSQL (`pgvector` + built-in `tsvector`), X API v2 (OAuth 2.0 PKCE + Bookmarks), and a pluggable AI adapter (`gemini`, `openai`, or `openai-compatible`). Scheduled background execution is wired via [vercel.json](../vercel.json) (`/api/cron`) and guarded by `BACKGROUND_ENABLED`.

```mermaid
flowchart LR
  Browser[Owner browser] --> Proxy[proxy.ts]
  Proxy --> App[Next.js 16 pages & route handlers]
  App --> DB[(Neon PostgreSQL + pgvector + tsvector)]
  App --> X[X OAuth 2.0 & /2/users/:id/bookmarks]
  App --> AI[Pluggable AI: Gemini / OpenAI / Compatible]
  Cron[Authenticated scheduler] --> App
```

## Module responsibilities

| Layer | Files | Responsibility |
| --- | --- | --- |
| Edge / Proxy | [proxy.ts](../proxy.ts), [next.config.ts](../next.config.ts) | Early `bookmark_session` cookie redirect on `/dashboard`, `Cache-Control: private, no-store`, strict CSP, HSTS (production) |
| App Router UI | `app/page.tsx`, `app/dashboard/**`, `app/*icon*`, `app/*image*`, `app/manifest.ts` | Server-rendered landing, custom brand icons/favicon, Open Graph & Twitter thumbnails, PWA manifest, overview, category tables/boards, detail editor, URL-synced search, settings |
| Route handlers | `app/api/**`, `app/auth/callback/route.ts` | Session enforcement, same-origin checks, bounded JSON parsing, export, delete, cron execution |
| Client components | `components/**`, `components/originkit/**` | Forms, `Cmd+K` command palette ([command-palette.tsx](../components/command-palette.tsx)), sliding navigation, live 4-stage sync timeline, drag-and-drop role board, pointer spotlight cards, and Originkit WebGL keycap (`BerylCap`) + footer arc (`PredictiveArc`) |
| Auth & crypto | [lib/auth.ts](../lib/auth.ts), [lib/security.ts](../lib/security.ts) | `React.cache` session lookup against PostgreSQL, owner lock, AES-256-GCM cipher, SHA-256 hashing |
| Validation & HTTP | [lib/schema.ts](../lib/schema.ts), [lib/http.ts](../lib/http.ts), [lib/env.ts](../lib/env.ts) | Shared Zod v4 contracts, 32 KiB streaming body guard, `AppError` formatting, per-user minute `rateLimit` |
| Data access & search | [lib/bookmarks.ts](../lib/bookmarks.ts), [lib/db.ts](../lib/db.ts) | Owner-scoped queries, atomic CTE recategorization, hybrid `tsvector` + exact cosine distance search, delete, export |
| Worker pipeline | [lib/jobs.ts](../lib/jobs.ts) | Incremental early-stop / full sync, 5-item micro-batches, expiring 180s lease fencing, backoff retries |
| Provider clients | [lib/x-api.ts](../lib/x-api.ts), [lib/llm.ts](../lib/llm.ts) | 5 MiB streamed JSON caps, `tweet.fields` + `note_tweet` + `referenced_tweets`, X scope checks, 30-day `ai_cache` |
| Install & verification | [schema.sql](../schema.sql), [scripts/migrate.mjs](../scripts/migrate.mjs), [scripts/setup-check.mjs](../scripts/setup-check.mjs) | Baseline SQL, SHA-256 versioned install, env validation without leaking secrets |

## Authentication, sync, and processing lifecycle

1. **Sign-in (`GET /api/auth` -> `GET /auth/callback`):** Generates S256 PKCE verifier + random state; stores SHA-256 state hash and AES-256-GCM encrypted verifier in `oauth_states` (capped at 20 unexpired rows globally plus 6 starts/minute per forwarded IP). Callback verifies single-use state, checks all 4 required scopes via `verifyGrantedScopes`, and enforces exact `OWNER_X_USER_ID` before encrypting tokens and issuing `bookmark_session`.
2. **Authorization:** `proxy.ts` performs an early cookie-presence redirect on `/dashboard` only; every private server component and API route independently verifies the database session and owner via `requireUser()`.
3. **Resumable leased jobs:** Syncing or processing acquires a 180-second `processing_lease` (`UUID`) on `users` and fences every bookmark/job database update behind `lease_until > NOW()`. Incremental mode walks pages only until a page produces zero new or content-changed items (after the initial completed sync); **Full re-sync** scans all pages.

```mermaid
sequenceDiagram
  participant UI as Dashboard UI
  participant API as /api/sync & /api/jobs
  participant DB as PostgreSQL
  participant X as X API v2
  participant AI as Gemini / OpenAI / Compatible

  UI->>API: POST /api/sync (incremental or full)
  API->>DB: Acquire 180s processing_lease
  API->>X: GET /2/users/:id/bookmarks (tweet.fields, note_tweet, referenced_tweets)
  X-->>API: Valid posts + optional partial errors[]
  API->>DB: Upsert bookmarks, increment skipped, stop early if unchanged
  UI->>API: POST /api/jobs (continue)
  API->>AI: Classify up to 5 items (strict JSON schema + 30d ai_cache)
  AI-->>API: Validated category + extracted fields
  API->>DB: Atomic CTE upsert + delete stale subtype rows
  API->>AI: Embed up to 5 items (1536-dim vector when enabled)
  API->>DB: Upsert embeddings & mark complete
```

## AI provider design and hybrid search

- **Pluggable LLM adapter ([lib/llm.ts](../lib/llm.ts)):** Routes classification (`generateContent` `responseSchema` for Gemini; `response_format` `json_schema` for OpenAI; `json_object` fallback for compatible servers) and 1536-dimensional embeddings (`embedContent` with `outputDimensionality: 1536` for Gemini; `/embeddings` for OpenAI). Cache keys incorporate content hash, provider, model ID, `LLM_BASE_URL`, and schema version.
- **Safety rules for AI extraction:** Unknown/unsupported values must stay `null`, non-`unsorted` classifications with zero populated fields are rejected back to `unsorted`, confidence `< 0.7` surfaces in **Needs Review**, and `manual_override = true` items retain their curated category/details across re-imports (including zero-text media posts).
- **Hybrid search ([lib/bookmarks.ts](../lib/bookmarks.ts)):**
  - **Keyword mode:** Free PostgreSQL `search_tsv @@ plainto_tsquery('simple', ...)` across bookmark text, quoted text, author handles, plus parameterized `ILIKE` matching on category subtype fields.
  - **Semantic mode:** Computes query embedding (`LLM_EMBEDDINGS_ENABLED=true`), runs exact cosine distance `<=>` in `pgvector` filtered by distance `<= 0.72`, and returns sorted matches without needing an approximate HNSW/IVFFlat index at single-owner scale.

## Extending or modifying BookmarkOS

- Adding an AI provider: extend `configuration` in [lib/env.ts](../lib/env.ts), default models and REST transport in [lib/llm.ts](../lib/llm.ts), and verification cases in [tests/database.test.ts](../tests/database.test.ts) + [tests/setup.test.ts](../tests/setup.test.ts).
- Adding a subtype field or state: update [schema.sql](../schema.sql) only via an approved forward migration plan once live data exists, mirror in [lib/schema.ts](../lib/schema.ts), update `saveClassification` / `bookmark_details`, and add component/test coverage.

## Deliberate boundaries

There is no ORM, Redis/external queue, separate worker service, multi-tenant tenancy model, image OCR/vision pipeline, or email digest. Collection pages cap at 30 records per page. Provider API calls between response and database persistence are at-most-least-once rather than distributed two-phase transactions—configure provider spending limits accordingly.
