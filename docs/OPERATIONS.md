# Deployment, operation and recovery

[Documentation index](../DOCUMENTATION.md)

## Release prerequisites

Obtain approval before deploying, installing a live database, or enabling automatic background runs. Resolve [release blockers](RELEASE_STATUS.md) first.

BookmarkOS targets Vercel (Next.js 16) + Neon PostgreSQL (`pgvector`). On Vercel Hobby, legacy Cron Jobs (`vercel.json`) run at most once per day (02:00 UTC) with up to 300s `maxDuration` on Fluid Compute; Vercel Schedules or an external authenticated scheduler (such as a scheduled GitHub Action curling `/api/cron` with `Authorization: Bearer $CRON_SECRET`) can trigger more frequent runs if needed. Pin Vercel/CI to Node `22` or `24` (`>=22.0.0 <25`).

Configure environment variables from [setup](SETUP.md) privately in hosting settings with the final HTTPS `APP_URL` and exact `/auth/callback`. Keep preview/staging databases separate from production. Run `npm run db:migrate` once against the approved destination.

## Schedule, leases, and spending

- `BACKGROUND_ENABLED=false` is the default. Enable it only after live X/AI verification, provider spending caps, and backup restore drills pass.
- `/api/cron` uses a 220-second work window inside the 300-second route limit, processes pending retries even if an incremental sync occurred within 20 hours, and cleans expired sessions, OAuth states, rate-limit windows, and 30-day-old `ai_cache` entries.
- Each worker batch acquires a 180-second lease (`processing_lease`) and re-checks lease ownership before writing.
- Incremental sync stops early once reaching already-imported unchanged bookmarks; manual **Full re-sync** scans all available pages.

## Live acceptance procedure

1. Connect your permitted X account and confirm another X identity or reduced-scope grant is rejected.
2. Run **Sync from X**, verify extracted categories, deadlines, note tweets, and quoted posts against X.
3. Edit a bookmark, refresh, run **Full re-sync**, and verify manual edits remain protected.
4. Change a role status to `applied` (and test `closed` auto-archive), then refresh.
5. Search via **Exact words** and **Meaning**, check URL reload persistence, and test `Cmd/Ctrl+K` quick jump.
6. Archive, restore, export JSON/CSV, and test permanent deletion on a disposable item.
7. Save preferences, inspect Settings processing history, sign out, and confirm private pages redirect to `/`.
8. After approval, enable `BACKGROUND_ENABLED=true`, observe one hosted scheduled run, and perform a Neon backup restore drill into a separate database before relying on production data.

## Troubleshooting

| Symptom | Operator action |
| --- | --- |
| Setup checklist on `/` | Run `npm run setup:check`; verify `.env.local` or hosting env vars |
| Callback rejected (`403` / `400`) | Verify Web App type, exact `X_CALLBACK_URL`, `OWNER_X_USER_ID`, and all 4 X scopes |
| Provider pause / cooldown | Wait for the displayed timezone countdown; check X/AI rate limits or quotas |
| `409 Conflict` on edit/worker | Refresh page for latest record version, or wait up to 3 minutes for lease expiry |
| Meaning search unavailable | Check `LLM_API_KEY`, `LLM_EMBEDDINGS_ENABLED`, or switch to **Exact words** |
| Generic failure | Correlate safe `requestId` / `jobId` in server logs; verify DB and provider health |

## Backup and rollback

Enable Neon backups/point-in-time recovery and test restoring into a separate database before launch. Back up `TOKEN_ENCRYPTION_KEY` separately from database exports. Roll back application deployments via Vercel's previous reviewed deployment; never run `schema.sql` over an existing populated database.
