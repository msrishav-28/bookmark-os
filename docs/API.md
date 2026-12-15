# HTTP API reference

[Documentation index](../DOCUMENTATION.md)

These routes support the first-party workspace. They are not a versioned public integration API. The authoritative contracts are route implementations and [lib/schema.ts](../lib/schema.ts).

## Authentication and transport

Private endpoints require the HTTP-only `bookmark_session` cookie to resolve to an unexpired session belonging to the configured owner. Browser mutations require `Origin` to equal `APP_URL` (logout also accepts same-origin `Referer` or `Sec-Fetch-Site: same-origin` for privacy browsers that omit `Origin`). JSON payload endpoints (`POST /api/jobs`, `POST /api/search`, `PATCH/DELETE /api/bookmarks/[id]`, `PATCH /api/settings`, and `POST /api/sync` when sending a body) require `Content-Type: application/json`, reject unknown fields on strict schemas, and limit parsed bodies to 32 KiB. `POST /api/sync` without a body and `POST /api/classify` require no request body. Do not put tokens in query strings.

| Method and route | Input | Success |
| --- | --- | --- |
| `GET /api/auth` | None (per-IP throttled + 20-state cap) | 303 to X; sets short-lived state cookie |
| `GET /auth/callback` | OAuth `code`, `state`, or provider error | Verifies scopes & owner, sets session, 303 to `/dashboard` |
| `POST /api/auth/logout` | Same-origin form submission | Invalidates current session; 303 to `/` |
| `POST /api/sync` | Optional `{mode: "incremental" \| "full"}` | `{job}`; starts/reuses sync job |
| `POST /api/classify` | No body required | `{job}`; starts/reuses pending classification/indexing work |
| `GET /api/jobs` | None | `{job}`; latest job or null |
| `POST /api/jobs` | `{action: "continue"}` or `{action: "retry"}` | `{job}` after a bounded batch (and 30d AI cache cleanup on completion) |
| `POST /api/search` | `query`, `mode`, `includeArchived` | `{items, mode}` |
| `PATCH /api/bookmarks/[id]` | One mutation (`edit`, `status`, `archive`, `restore`, `retry`) | `{bookmark}` with current version |
| `DELETE /api/bookmarks/[id]` | `{version}` | `{deleted: true, id}` |
| `GET /api/export` | `?format=json` or `?format=csv` | Downloadable JSON or formula-safe CSV attachment |
| `PATCH /api/settings` | `graduation_year`, `timezone` | `{saved: true}` |
| `GET /api/cron` | `Authorization: Bearer` scheduling secret | `{state}` when skipped/paused, otherwise `{job}` |

The cron route is a server-to-server endpoint protected by `CRON_SECRET`. It runs incremental sync or pending classification/embedding when `BACKGROUND_ENABLED=true`.

## Input details

- Search `query` is trimmed and must contain 2 to 300 characters. `mode` is `semantic` or `keyword`; `includeArchived` is boolean. `keyword` mode uses free PostgreSQL full-text (`tsvector`) + substring matching; `semantic` mode requires `LLM_EMBEDDINGS_ENABLED=true` and applies a cosine-distance relevance threshold (`<= 0.72`).
- Settings accept integer graduation years `2000..2100` and validated IANA timezones (`Asia/Kolkata`, `UTC`, etc.).
- Bookmark IDs are positive signed-BIGINT decimal strings. `PATCH` and `DELETE` require the current nonnegative integer `version`. Category edits (`editSchema`) require at least one populated field when category is not `unsorted`.
- Collection pages read server-side using `listSchema` (`category`, `q`, `view`, `page`, `status`, `eligibility`, `mode`, `pricing`, `level`, `type`, `failedOnly`) with 30 items per page and a real `total` count.

## Errors and limits

JSON failures return `{error, code, requestId}`. Temporary rate/provider limits include `Retry-After`. Common statuses are `400` invalid fields, `401` unauthenticated, `403` wrong origin/owner/scopes, `404` absent bookmark, `409` stale version or active worker, `413` oversized body, `415` wrong content type, `429` throttling, and `500`/`502`/`503` upstream or internal errors.

Start requests allow 5/minute; search allows 10/minute; export allows 10/minute; batch and edit/delete operations allow 60/minute per operation kind. Unauthenticated `/api/auth` starts are limited to 6/minute per forwarded IP and 20 total unexpired `oauth_states` rows.
