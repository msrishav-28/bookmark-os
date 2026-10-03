# Deployment, operation and recovery

[Documentation index](../DOCUMENTATION.md)

## Release prerequisites

Publishing source to GitHub is not a production release. Obtain separate approval before deploying, installing the database or enabling paid automatic processing. Resolve [release blockers](RELEASE_STATUS.md) first.

Use the existing Next.js application with a fresh Neon database. Vercel scheduling configuration is supplied in `vercel.json`; no hosting resources are provisioned by this repository. Confirm the chosen account's runtime limits and pricing rather than assuming a plan entitlement.

Configure the private variables from [setup](SETUP.md) in hosting settings. Use a final HTTPS `APP_URL` and exact registered `/auth/callback` URL. Keep preview/test storage separate from production. Run the approved fresh-database installer once against the verified destination. Build and deploy through the operator's approved release process; no automatic database installation occurs on application startup.

## Schedule and spending

`vercel.json` requests `/api/cron` daily at `0 2 * * *` (02:00 UTC, 07:30 India time). Actual execution timing depends on hosting. The route declares a 300-second maximum and loops over batches within a 220-second work window. The host may impose tighter limits.

`BACKGROUND_ENABLED=false` is the default. Keep it disabled until live import, provider permissions, spending controls and backup recovery are verified. The scheduler must send the configured bearer secret. Manual processing remains available while scheduling is paused.

Each batch owns an expiring account lease of up to three minutes. Database requests have a ten-second timeout. Provider requests are bounded. A stopped job can resume after the lease expires. Large libraries can require multiple invocations; a single daily run is not a completion guarantee.

AI cache cleanup removes entries older than thirty days when housekeeping runs. Cached results reduce repeat calls but do not guarantee exactly-once charging after a crash. Configure spending controls in the provider account. Confirm X access and billing independently.

## Live acceptance

1. Connect the permitted X account and confirm another account is rejected.
2. Import actual bookmarks and compare source posts against extracted categories, links and deadlines.
3. Edit a bookmark, refresh, import again and confirm reviewed details remain.
4. Change a role to Applied, refresh, and verify the board agrees.
5. Search by meaning and exact words. Archive and restore an item.
6. Save timezone and graduation year, then refresh to confirm them.
7. Sign out and confirm private pages require sign-in.
8. After approval, enable scheduling and confirm a subsequent hosted daily run in Settings and server logs.
9. Restore a backup into separate storage and verify records, owner access and search data.

## Troubleshooting

| Symptom | Operator action |
| --- | --- |
| Setup notice or sign-in unavailable | Run `npm run setup:check`; verify settings privately |
| Callback rejected | Check exact origin/callback, Web App type, permitted owner and expired/used state |
| X connection rejected | Check provider access and reconnect through Settings |
| Work waiting after rate limiting | Respect retry timing; inspect safe provider error code and account quota |
| Worker busy | Wait for the active step or lease expiry; do not launch competing manual database edits |
| Run finished with failed items | Review the failure count; inspect an item, queue retry, then Process pending |
| Meaning search incomplete | Check embedding failures; use exact words while resolving provider access |
| Save conflict | Refresh the record and reapply the intended change to its latest version |
| Generic server failure | Correlate `requestId` or `jobId` with safe server logs; verify DB connectivity and configuration |

Logs include safe event/code identifiers and selected database error codes, not raw payloads or SQL parameters. There is no external alerting integration or uptime monitor included. Establish operator monitoring before launch. Do not promise a service-level objective that has not been agreed and measured.

## Backup and rollback

Enable the selected database plan's backup features and perform a restore drill before release. Protect the encryption key separately from the database backup. Its loss prevents reading stored X credentials and may require reconnection; do not replace it casually.

Roll back application code using the previous reviewed deployment. Never automatically reverse stored-data changes, reset a shared database or overwrite a backup. The version-1 installer is not a rollback tool. Future data changes require a reviewed recovery plan.

During development a local `.recovery/before-implementation.zip` snapshot was retained. It is excluded from Git and is not a production backup or part of a fresh clone. Recover into a separate folder before comparing files. Git history preserves published source, not database records or secret settings.
