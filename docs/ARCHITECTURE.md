# Architecture

[Documentation index](../DOCUMENTATION.md)

## System map

BookmarkOS has one customer-facing Next.js application and server routes in the same project. Neon PostgreSQL stores records and job state. X supplies bookmarks and account authorization; OpenAI provides structured classification and embeddings. Scheduled processing is configured for Vercel, but no deployment is implied.

```mermaid
flowchart LR
  Browser[Owner browser] --> App[Next.js pages and routes]
  App --> DB[(Neon PostgreSQL and pgvector)]
  App --> X[X OAuth and bookmarks]
  App --> AI[OpenAI classification and embeddings]
  Cron[Authenticated daily scheduler] --> App
```

## Responsibilities

| Area | Responsibility |
| --- | --- |
| `app/dashboard` | Authenticated server pages and collection/detail views |
| `app/api`, `app/auth` | HTTP boundaries, sign-in and callback handling |
| `components` | Forms, navigation, job controls and role board |
| `lib/auth.ts`, `lib/security.ts` | Verified sessions, owner restriction, encryption and hashes |
| `lib/schema.ts`, `lib/http.ts` | Shared validation, bounded JSON input, safe errors and rate limits |
| `lib/bookmarks.ts` | Owner-scoped reads, filtering, atomic category saves and search |
| `lib/jobs.ts` | Import checkpoints, retries, worker lease and processing phases |
| `lib/x-api.ts`, `lib/llm.ts` | Provider boundaries and response validation |
| `schema.sql`, `scripts/migrate.mjs` | Fresh database baseline and checksum ledger |

## Request and processing flow

Sign-in uses PKCE and single-use state. The callback verifies the returned X identity against the configured owner before storing encrypted credentials or issuing a session. Pages and APIs verify the session in the database; middleware only provides an early redirect.

Starting an import creates or reuses one unfinished job. Each worker acquires an expiring account lease. One batch imports an X page or processes one item. Imported records and the next-page cursor commit together. Classification is validated and saved with category details atomically; embeddings are associated with the source content hash. Manual edits use version checks and are preserved across reimports.

Jobs progress through `sync`, `classify`, `embed`, and `complete`. States distinguish pending, running, waiting, failed and complete. Provider rate limits pause work; bounded retries leave failures visible. The UI continues batches while open. The daily route performs bounded work and leaves progress resumable.

## Deliberate boundaries

There is no separate queue service, worker deployment, ORM, email service or public multi-user API. Exact vector search is used for the personal library; there is no approximate vector index. Collection pages are bounded. A large initial import can require several runs. AI requests can be repeated after a crash between a provider response and its local save; exactly-once billing is not guaranteed.

See [data model](DATA_MODEL.md), [API](API.md), [security](../SECURITY.md) and [operations](OPERATIONS.md) for detailed boundaries.
