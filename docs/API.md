# HTTP API reference

[Documentation index](../DOCUMENTATION.md) | [Architecture](ARCHITECTURE.md) | [Data model](DATA_MODEL.md)

These route handlers serve the first-party Next.js workspace rather than an external public API. Authoritative validation lives in [lib/schema.ts](../lib/schema.ts) and individual handlers under `app/api/` and `app/auth/`.

## Security and transport rules

- **Authentication:** Every private route verifies the HTTP-only `bookmark_session` cookie against `sessions` + `users` (`OWNER_X_USER_ID`) in PostgreSQL via `requireUser()`.
- **Same-origin CSRF checks:** State-changing routes enforce `Origin === new URL(APP_URL).origin` (`assertOrigin`). `POST /api/auth/logout` also accepts same-origin `Referer` or `Sec-Fetch-Site: same-origin` when privacy browsers omit `Origin` on cross-window/form submits.
- **Payload boundaries:** JSON handlers use streaming size verification capped at `32,768` bytes (`413` if exceeded), require `application/json` (`415` otherwise), and reject unrecognized keys via Zod `.strict()`. (`POST /api/sync` accepts either an empty body or JSON `{ mode }`; `POST /api/classify` takes no request body.)

## Endpoints

| Method and path | Auth & CSRF | Request input | Success response | Rate limit |
| --- | --- | --- | --- | --- |
| `GET /api/auth` | Public entry | Query unused; sets short-lived state cookie | `303` to X OAuth 2.0 authorize URL | `6/min` per forwarded IP + `20` active `oauth_states` cap |
| `GET /auth/callback` | Single-use OAuth state cookie + DB row | `code`, `state` (or X `error`) | Verifies owner & scopes, creates session cookie, `303` to `/dashboard` | State consumed once |
| `POST /api/auth/logout` | Verified session + Origin/Referer/`Sec-Fetch-Site` | Form/POST (no JSON required) | Deletes DB session, clears cookie, `303` to `/` | Same-origin enforced |
| `POST /api/sync` | Verified session + `assertOrigin` | Optional JSON `{ mode: "incremental" \| "full" }` | `{ job }` | `5/min` (`start`) |
| `POST /api/classify` | Verified session + `assertOrigin` | None | `{ job }` | `5/min` (`start`) |
| `GET /api/jobs` | Verified session | None | `{ job: Job \| null }` | Verified owner read |
| `POST /api/jobs` | Verified session + `assertOrigin` | `{ action: "continue" \| "retry" }` | `{ job }` (also prunes 30d+ `ai_cache` on completion) | `60/min` (`batch`) |
| `POST /api/search` | Verified session + `assertOrigin` | `{ query, mode: "semantic" \| "keyword", includeArchived }` | `{ items, mode }` | `10/min` (`search`) |
| `PATCH /api/bookmarks/[id]` | Verified session + `assertOrigin` | One action: `edit`, `status`, `archive`, `restore`, or `retry` with `version` | `{ bookmark }` | `60/min` (`edit`) |
| `DELETE /api/bookmarks/[id]` | Verified session + `assertOrigin` | `{ version }` | `{ deleted: true, id }` | `60/min` (`edit`) |
| `GET /api/export` | Verified session | `?format=json` *(default)* or `?format=csv` | Download attachment (`Cache-Control: private, no-store`) | `10/min` (`export`) |
| `PATCH /api/settings` | Verified session + `assertOrigin` | `{ graduation_year, timezone }` | `{ saved: true }` | Verified owner write |
| `GET /api/cron` | `Authorization: Bearer $CRON_SECRET` | None | `{ state }` (`paused`/`not_connected`/`already_synced`) or `{ job }` | Scheduled server route |

## Mutation & validation details

- **`PATCH /api/bookmarks/[id]` actions** (`mutationSchema`):
  - `edit`: `{ action: "edit", data: { version, category, roles, hackathons, tools, resources } }` — non-`unsorted` edits require at least one populated field in that subtype object.
  - `status`: `{ action: "status", status: "saved" | "applied" | "interviewing" | "closed", version }` — only applies to `roles`.
  - `archive` / `restore` / `retry`: `{ action, version }`.
- **Search (`POST /api/search`)**: `query` trimmed (`2..300` chars). `semantic` throws `400 EMBEDDINGS_DISABLED` if `LLM_EMBEDDINGS_ENABLED=false`.
- **Settings (`PATCH /api/settings`)**: `graduation_year` integer `2000..2100`; validated IANA `timezone` string (`UTC` or `Region/City` accepted by `Intl.DateTimeFormat`).
- **CSV export (`GET /api/export?format=csv`)**: Escapes RFC-4180 quotes and neutralizes leading `=`, `+`, `-`, `@`, tab, or carriage-return characters with a leading `'`.

## Error envelope & status codes

All JSON errors share `{ error, code, requestId }` and set `Retry-After` headers when temporary backoff applies.

| HTTP status | Observed `code` values | Meaning |
| --- | --- | --- |
| `400` | `INVALID_INPUT`, `INVALID_STATE`, `INVALID_CODE`, `INVALID_ACCOUNT`, `EMBEDDINGS_DISABLED`, `EMPTY_TEXT`, `TEXT_TOO_LONG` | Request failed Zod validation, PKCE state expired/reused, or embedding disabled |
| `401` | `UNAUTHORIZED`, `X_UNAUTHORIZED`, `OpenAI_UNAUTHORIZED`, `Gemini_UNAUTHORIZED` | Missing/expired session, cron secret mismatch, or invalid upstream API token |
| `403` | `FORBIDDEN`, `MISSING_PERMISSION`, `X_FORBIDDEN`, `OpenAI_FORBIDDEN`, `Gemini_FORBIDDEN` | Origin mismatch, non-owner X account, or missing X OAuth scope |
| `404` | `NOT_FOUND` | Bookmark does not exist for authenticated owner |
| `409` | `CONFLICT`, `BUSY`, `CONNECTION_CHANGED` | Stale optimistic `version`, active 180s worker lease held, or owner rotated tokens |
| `413` / `415` | `INVALID_INPUT` | Request body over `32,768` bytes (`413`) or missing `application/json` (`415`) |
| `429` | `RATE_LIMIT`, `SIGN_IN_LIMIT`, `X_LIMIT`, `OpenAI_LIMIT`, `Gemini_LIMIT` | Per-route minute cap, sign-in throttle, or upstream provider rate limit |
| `500` / `502` / `503` | `INTERNAL`, `AI_INVALID`, `AI_INCOMPLETE`, `X_CURSOR`, `X_PARTIAL_RESPONSE`, `*_ERROR`, `*_INVALID_RESPONSE`, `*_TOO_LARGE`, `*_NETWORK` | Unhandled server failure, invalid/oversized upstream payload, or network outage |
