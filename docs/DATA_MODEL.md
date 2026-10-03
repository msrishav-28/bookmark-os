# Data model and lifecycle

[Documentation index](../DOCUMENTATION.md)

[schema.sql](../schema.sql) is the fresh-install source of truth. [lib/schema.ts](../lib/schema.ts) defines application validation. Read both before changing queries. The SQL schema uses identity BIGINT keys for users, bookmarks and jobs, foreign keys, constrained state values and owner-specific uniqueness.

| Relation | Stored responsibility |
| --- | --- |
| `users` | X identity, encrypted credentials, preferences, last import and account worker lease |
| `sessions` | Hashed session token, user and expiration |
| `oauth_states` | Hashed one-time state, encrypted PKCE verifier and expiration |
| `bookmarks` | Owner, unique X post, source payload/text, processing state, review/archive flags and version |
| `roles` | Company, role details, eligibility, deadline and application status |
| `hackathons` | Event, registration deadline, event dates and participation details |
| `tools` | Name, pricing, link and description |
| `resources` | Tags, resource type and skill level |
| `embeddings` | One 1536-dimensional vector, source hash and model per bookmark |
| `jobs` | Phase, state, continuation cursor, counts and retry information |
| `ai_cache` | Content/model-derived key and validated cached result |
| `request_limits` | Per-user, operation and minute counters |
| `schema_versions` | Installer-managed version/checksum ledger, created by the installer |

`bookmark_details` is a view joining category information and computing archive eligibility. Only the selected category's details are exposed. Earlier category rows can remain stored when a category changes; they are not separate visible bookmarks.

## Invariants

- `(user_id, x_post_id)` prevents duplicate imports for an owner.
- The partial jobs index permits only one unfinished job per user, including a failed job awaiting retry.
- `content_hash` invalidates stale search vectors when source text changes. `manual_override` protects reviewed classification.
- `version` detects competing edits. A stale write is rejected rather than overwriting newer work.
- `imported_at` is the first local import time. `published_at` is the source post time. Neither claims to be the original bookmark-save time.
- Instants use `TIMESTAMPTZ`. Mixed date-only and timestamp deadlines are stored as validated ISO text to preserve their meaning. Do not write unvalidated dates directly to these fields; the view casts timestamp values.
- Archive is a retained-record state. Automatic expiry respects the user's timezone and application status. `keep_active` overrides automatic expiry.

## Installation and future changes

The installer uses a transaction, an advisory lock and a SHA-256 baseline checksum. An already-applied matching version exits without changes. A changed applied baseline is rejected. An original unversioned database containing `users` is rejected. Extension permission is required for `vector`.

The current installer handles version 1 only. There is no general incremental migration runner or automatic rollback. For future database changes, design an approved numbered change with backup, lock-duration assessment, validation and recovery before implementation. Never reset an existing database to fit new code.

Indexes cover owner/category listing, pending processing, session ownership and job history. There is no database row-level security policy; application ownership checks are essential. Backup and recovery procedures are in [operations](OPERATIONS.md).
