# Data model and lifecycle

[Documentation index](../DOCUMENTATION.md) | [Architecture](ARCHITECTURE.md) | [API reference](API.md)

[schema.sql](../schema.sql) is the fresh-install source of truth and [lib/schema.ts](../lib/schema.ts) defines application-layer Zod validation. Read both before changing queries. All user/bookmark/job relations use `BIGINT GENERATED ALWAYS AS IDENTITY` primary keys, `ON DELETE CASCADE` foreign keys, constrained `CHECK` enums, and owner-scoped uniqueness.

## Entity relationship diagram

```mermaid
erDiagram
  users ||--o{ sessions : owns
  users ||--o{ bookmarks : owns
  users ||--o{ jobs : runs
  users ||--o{ request_limits : throttles
  bookmarks ||--o| roles : has
  bookmarks ||--o| hackathons : has
  bookmarks ||--o| tools : has
  bookmarks ||--o| resources : has
  bookmarks ||--o| embeddings : indexed_by

  users {
    bigint id PK
    text x_user_id UK
    text handle
    text timezone
    integer graduation_year
    timestamptz last_synced_at
    uuid processing_lease
    timestamptz lease_until
  }
  bookmarks {
    bigint id PK
    bigint user_id FK
    text x_post_id
    text category
    double precision confidence_score
    boolean manual_override
    timestamptz archived_at
    boolean keep_active
    tsvector search_tsv
    integer version
  }
  jobs {
    bigint id PK
    bigint user_id FK
    text phase
    text state
    text mode
    integer imported
    integer processed
    integer skipped
  }
```

## Relations and views

| Relation | Stored responsibility |
| --- | --- |
| `users` | Single-owner X identity, AES-256-GCM encrypted OAuth tokens, timezone/graduation preferences, `last_synced_at`, worker `processing_lease` |
| `sessions` | SHA-256 hashed session cookie tokens (`token_hash`), owner `user_id`, expiry timestamp |
| `oauth_states` | SHA-256 hashed single-use OAuth states, encrypted PKCE verifier, expiry timestamp |
| `bookmarks` | Owner bookmark text, expanded JSON payload, `media_urls`, `quoted_text`, `quoted_author`, generated `search_tsv`, processing state, archive flags, `content_hash`, optimistic `version` |
| `roles` | `company`, `title`, `location`, `remote`, `stipend`, `eligibility`, `apply_link`, `deadline`, `poster_handle`, `status` (`saved`/`applied`/`interviewing`/`closed`) |
| `hackathons` | `event_name`, `mode` (`online`/`offline`/`hybrid`), `reg_deadline`, `event_dates`, `prize`, `team_size`, `link` |
| `tools` | `name`, `pricing_model` (`free`/`freemium`/`paid`/`open_source`/`trial`), `url`, `one_line_desc` |
| `resources` | `topic_tags`, `type` (`thread`/`article`/`repo`/`video`/`other`), `skill_level` (`beginner`/`intermediate`/`advanced`) |
| `embeddings` | One `vector(1536)` embedding, `content_hash`, and `model` per bookmark |
| `jobs` | `phase` (`sync`/`classify`/`embed`/`complete`), `state` (`pending`/`running`/`waiting`/`failed`/`complete`), `mode` (`incremental`/`full`), cursor, `imported`/`processed`/`skipped`/`failures`, `next_attempt_at` |
| `ai_cache` | `cache_key` (includes content hash, provider, model, `LLM_BASE_URL`), validated JSON result, `created_at` |
| `request_limits` | Minute-bucketed `(user_id, kind, window_start)` request counters |
| `schema_versions` | Installer-created baseline version (`1`), SHA-256 checksum, install timestamp |
| `bookmark_details` *(view)* | Joins `bookmarks`, `users`, and all 4 subtype tables while masking non-selected category JSON and computing `is_archived` |

## Key indexes and constraints

- `bookmarks_owner_category_idx`: `(user_id, category, imported_at DESC, id DESC)` plus `UNIQUE(user_id, x_post_id)` for idempotent imports.
- `bookmarks_processing_idx`: `(user_id, classification_state, embedding_state, retry_at)` for bounded 5-item worker selection.
- `bookmarks_search_tsv_idx`: `GIN(search_tsv)` over coalesced author, quoted author, text, and quoted text (`'simple'` config).
- `jobs_one_active_per_user`: `UNIQUE(user_id) WHERE state IN ('pending','running','waiting')` so failed or completed jobs stay in history without blocking new jobs.
- `ai_cache_created_idx`: `(created_at)` supporting 30-day cache retention sweeps.

## Behavioral invariants

- **Strict category isolation:** `saveClassification` atomically deletes stale rows from sibling subtype tables inside one CTE, and `bookmark_details` exposes subtype JSON and role `status` strictly when `b.category` matches that table.
- **Safe deadline expiry:** `YYYY-MM-DD` dates expire after the end of that calendar day in `users.timezone`; `YYYY-MM-DDTHH:MM...` timestamps match regex guards before `::timestamptz` casts. `closed` roles, expired `saved` roles, and expired hackathons auto-archive unless `keep_active = TRUE`. `applied` and `interviewing` roles stay active past deadlines.
- **Optimistic concurrency:** Bookmark mutations (`PATCH`) and permanent deletions (`DELETE`) require the expected integer `version` (`409 Conflict` on mismatch).
- **Content protection:** `content_hash` covers author, expanded text/note text, quoted author, and quoted text. Re-imports refresh changed source text while keeping `manual_override = TRUE` classifications intact.

## Installation and upgrades

[scripts/migrate.mjs](../scripts/migrate.mjs) acquires transaction advisory lock `73102844`, verifies whether an existing database is unversioned before installing [schema.sql](../schema.sql), splits SQL cleanly across comments/quotes/dollar tags, records the SHA-256 checksum, and exits idempotently if an approved version-1 checksum matches. Once live data exists, future structural changes must use an approved numbered forward migration plan rather than editing `schema.sql`.
