# HTTP API reference

[Documentation index](../DOCUMENTATION.md)

These routes support the first-party workspace. They are not a versioned public integration API. The authoritative contracts are route implementations and [lib/schema.ts](../lib/schema.ts).

## Authentication and transport

Private endpoints require the HTTP-only `bookmark_session` cookie to resolve to an unexpired session belonging to the configured owner. Browser mutations also require `Origin` to equal the configured application origin. JSON endpoints require `Content-Type: application/json`, reject unknown fields where strict schemas are used, and limit parsed bodies to 32 KiB. Do not put tokens in query strings or documentation examples.

| Method and route | Input | Success |
| --- | --- | --- |
| `GET /api/auth` | None | 303 to X; sets a short-lived state cookie |
| `GET /auth/callback` | OAuth `code`, `state`, or provider error | Verified owner receives a session and redirect |
| `POST /api/auth/logout` | Same-origin form submission | Invalidates current session; 303 to home |
| `POST /api/sync` | No body required | `{job}`; starts/reuses import work |
| `POST /api/classify` | No body required | `{job}`; starts/reuses pending classification/indexing work |
| `GET /api/jobs` | None | `{job}`; latest job or null |
| `POST /api/jobs` | `{action: "continue"}` or `{action: "retry"}` | `{job}` after a bounded batch |
| `POST /api/search` | `query`, `mode`, `includeArchived` | `{items, mode}` |
| `PATCH /api/bookmarks/[id]` | One mutation described below | `{bookmark}` with current version |
| `PATCH /api/settings` | `graduation_year`, `timezone` | `{saved: true}` |
| `GET /api/cron` | `Authorization: Bearer` scheduling secret | `{state}` when skipped/paused, otherwise `{job}` |

The cron route is the deliberate server-to-server exception to browser mutation rules. It has no browser-session authorization path and must not be called with a user cookie as a substitute for its secret.

## Input details

Search `query` is trimmed and must contain 2 to 300 characters. `mode` is `semantic` or `keyword`; `includeArchived` is required boolean. Semantic search requires the AI service and current stored embeddings.

Settings accept an integer graduation year from 2000 to 2100 and a validated timezone such as `Asia/Kolkata` or `UTC`.

Bookmark IDs are positive signed-BIGINT-compatible decimal strings. Mutations require a nonnegative integer version from the last read:

```json
{"action":"status","status":"applied","version":1}
```

Other lifecycle actions are `archive`, `restore` and `retry`, each with `version`. Status values are `saved`, `applied`, `interviewing` and `closed` and apply to roles.

For an edit, send `{action: "edit", data: {...}}`. `data` includes `version`, `category`, and all four nullable detail objects: `roles`, `hackathons`, `tools`, `resources`. The selected category must have its detail object unless it is `unsorted`. Category fields, enum values and size limits are defined in the shared schema. URLs permit HTTP/HTTPS without embedded credentials. Deadlines permit valid ISO dates or offset-aware timestamps. Use the existing editor rather than inventing a partial update shape.

Collection pages use server-side reads, not a separate GET bookmarks API. Their query filters are validated through `listSchema`: category, query text, view, page, status, eligibility and category-specific mode/pricing/level/type. Pages display up to 30 items.

## Errors and limits

JSON failures return `{error, code, requestId}`. Known temporary failures can include `Retry-After`. Common statuses are 400 invalid fields, 401 unauthenticated, 403 wrong origin/owner, 404 absent or inaccessible bookmark, 409 stale version or active-worker conflict, 415 wrong content type, 429 throttling, and 500 unexpected internal failure. Provider-specific failures are mapped in `lib/x-api.ts`; do not assume every provider outage has the same status.

Start requests share a five-per-minute owner limit; search is ten per minute; batch and edit operations allow sixty per minute per operation kind. Sign-in state is capped at twenty outstanding attempts, each expiring after ten minutes. These are application limits, not provider quotas or a complete denial-of-service defense.
