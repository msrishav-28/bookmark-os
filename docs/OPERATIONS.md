# Deployment, operation, and recovery

[Documentation index](../DOCUMENTATION.md) | [Setup guide](SETUP.md) | [Release status](RELEASE_STATUS.md)

## Production target (Vercel + Neon)

BookmarkOS targets **Vercel** (Next.js 16, Node `22` or `24` per `>=22.0.0 <25` in [package.json](../package.json)) and **Neon PostgreSQL** (`pgvector`).

```mermaid
flowchart LR
  Dev[Local verified code] --> Env[Set Production Env Vars in Vercel]
  Env --> DB[Approve & Run npm run db:migrate on Fresh Neon DB]
  DB --> Deploy[Deploy to Vercel HTTPS]
  Deploy --> LiveCheck[Run Owner Live Acceptance Checklist]
  LiveCheck --> CronOn[Set BACKGROUND_ENABLED=true & Verify Backup Restore]
```

### Scheduling options

- **Vercel Hobby:** [vercel.json](../vercel.json) defines one daily legacy cron trigger (`0 2 * * *`, 02:00 UTC) against `/api/cron`, with `maxDuration = 300` supported under Fluid Compute.
- **More frequent syncs:** Keep Vercel or trigger `/api/cron` from an external authenticated scheduler (e.g., GitHub Actions cron with `Authorization: Bearer $CRON_SECRET`) on your desired cadence.
- `/api/cron` operates within a 220-second work window, still drains pending classification/embedding retries if incremental sync already ran within 20 hours, and cleans expired sessions, OAuth states, stale rate limits (`> 1 day`), and `ai_cache` entries older than 30 days.

## Deployment rules

1. Keep production and preview Neon databases strictly separate.
2. Set `APP_URL` to your exact HTTPS origin and `X_CALLBACK_URL` to `${APP_URL}/auth/callback` in Vercel environment variables.
3. Run `npm run setup:check` and `npm run db:migrate` against the approved fresh Neon database once. Never run `schema.sql` over an existing populated database.
4. Keep `BACKGROUND_ENABLED=false` until you complete every step of the live acceptance checklist below.

## Live acceptance checklist (real account)

1. Connect your permitted X account; verify a non-owner X account or unchecked bookmark permission is blocked (`403`).
2. Run **Sync from X**; verify imported counts, long note posts, quoted posts, deadlines, and category extractions against X.
3. Edit a bookmark manually, refresh, run **Full re-sync**, and verify your manual edits survive unchanged.
4. Move a role to `applied` and `closed`; verify `closed` moves to **Archive** and `applied` stays active past its deadline.
5. Test both **Meaning** and **Exact words** search, verify URL reload preserves filters, and test `Cmd+K` / `Ctrl+K` quick jump.
6. Test archiving, **Keep active** restoration, JSON & CSV exports, and permanent delete on a disposable bookmark.
7. Confirm settings save cleanly, verify Settings job history (`mode`, `imported`, `processed`, `skipped`), and sign out.
8. Enable `BACKGROUND_ENABLED=true`, observe one live `/api/cron` run, and complete one Neon restore drill into a separate branch/database.

## Operator troubleshooting

| Symptom | Operator action |
| --- | --- |
| Landing screen shows setup checklist | Run `npm run setup:check`; verify missing or mismatched hosting env vars |
| Callback rejected (`403` / `400`) | Confirm X Developer **Web App** type, exact `X_CALLBACK_URL`, numeric `OWNER_X_USER_ID`, and all 4 X scopes |
| Job paused on provider countdown | Inspect `last_error` in Settings or server logs (`X_LIMIT`, `Gemini_LIMIT`, `OpenAI_LIMIT`); wait for retry timer |
| `409 Conflict` or `BUSY` | Reload item to refresh `version`, or wait up to `180s` for an interrupted worker lease to expire |
| Meaning search unavailable | Check `LLM_API_KEY` and `LLM_EMBEDDINGS_ENABLED`, or switch search mode to **Exact words** |
| Unexpected `500` error | Look up the returned UUID `requestId` in Vercel logs (`request_failed`, `job_failed`, `processing_failed`) |

## Backups and rollback

- Enable Neon automated backups / point-in-time recovery before relying on live data.
- Store `TOKEN_ENCRYPTION_KEY` in a separate secret backup outside Neon—without it, stored X credentials cannot be decrypted after a database restore.
- Roll back application code via Vercel's previous deployment; database structural upgrades require an explicit forward migration plan.
