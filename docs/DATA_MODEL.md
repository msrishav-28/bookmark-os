# Data model and lifecycle

[Documentation index](../DOCUMENTATION.md)

[schema.sql](../schema.sql) is the fresh-install source of truth. [lib/schema.ts](../lib/schema.ts) defines application validation. Read both before changing queries. The SQL schema uses identity `BIGINT` keys for users, bookmarks and jobs, cascading foreign keys (`ON DELETE CASCADE`), constrained state values and owner-specific uniqueness.

| Relation | Stored responsibility |
| --- | --- |
| `users` | X identity, encrypted credentials, preferences, last import and account worker lease |
| `sessions` | Hashed session token, user and expiration |
| `oauth_states` | Hashed one-time state, encrypted PKCE verifier and expiration |
| `bookmarks` | Owner, unique X post, source payload/text, media URLs, quoted post fields, `search_tsv`, processing state, review/archive flags and version |
| `roles` | Company, role details, eligibility, deadline and application status |
| `hackathons` | Event, registration deadline, event dates and participation details |
| `tools` | Name, pricing, link and description |
| `resources` | Tags, resource type and skill level |
| `embeddings` | One 1536-dimensional vector, source hash and model per bookmark |
| `jobs` | Phase, state, sync mode (`incremental`/`full`), continuation cursor, counts (`imported`, `processed`, `skipped`) and retry info |
| `ai_cache` | Content/provider/model-derived key and validated cached result, indexed by `created_at` |
| `request_limits` | Per-user, operation and minute counters |
| `schema_versions` | Installer-managed version/checksum ledger, created by the installer |

`bookmark_details` is a view joining category information and computing archive eligibility. Only the selected category's details and status (`CASE WHEN b.category='roles' ...`) are exposed; `saveClassification` atomically deletes stale rows from the other subtype tables on category changes.

## Invariants

- `(user_id, x_post_id)` prevents duplicate imports for an owner.
- The partial jobs index permits only one active job (`pending`, `running`, `waiting`) per user, so a historical `failed` job does not block a fresh run.
- `content_hash` (computed over author, expanded text/note text, and quoted author/text) invalidates stale search vectors when source content changes. `manual_override` protects reviewed classification—even for empty-text media bookmarks.
- `version` detects competing edits and deletes. A stale write is rejected (`409 Conflict`) rather than overwriting newer work.
- `imported_at` is the first local import time. `published_at` is the source post time. Neither claims to be the original bookmark-save time.
- Instants use `TIMESTAMPTZ`. Mixed date-only and timestamp deadlines are stored as validated ISO text; the view guards casts with format regexes before casting to `timestamptz`.
- Archive is a retained-record state (permanent deletion is an explicit separate action). `closed` roles, expired `saved` roles, and expired hackathons auto-archive unless `keep_active` is enabled. Applied and interviewing roles remain active after their deadline. Date-only deadlines expire after that day in the user's selected timezone.

## Installation and future changes

The installer ([scripts/migrate.mjs](../scripts/migrate.mjs)) uses a transaction, an advisory lock (`73102844`), safe comment/quote-aware SQL statement splitting, and a SHA-256 baseline checksum. Concurrent fresh runs resolve idempotently against the checksum ledger. An existing unversioned database containing `users` is rejected. Extension permission is required for `vector`.

The current installer handles version 1 only. Future database changes require a reviewed, numbered migration plan with backup, lock-duration assessment and recovery verification before implementation. Backup and recovery procedures are in [operations](OPERATIONS.md).
