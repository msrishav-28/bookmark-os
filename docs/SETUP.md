# Local setup and configuration

[Documentation index](../DOCUMENTATION.md)

## Requirements

Use Node.js 22 or 24 and npm. The package engine range is `>=22 <25`; exact dependencies are locked in `package-lock.json`. Live operation requires a fresh Neon PostgreSQL database with pgvector, an X confidential Web App with bookmark API access, and an OpenAI project key. Provider access and pricing must be checked in the respective accounts before enabling paid work.

Tests can run without real service credentials. See [testing](TESTING.md).

## Install

```sh
npm ci
```

Copy `.env.example` to `.env.local` using your file manager. On PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Do not overwrite an existing private configuration. Fill values locally; do not paste credentials into chat, documentation or Git.

## Configuration reference

| Variable | Purpose and expected value |
| --- | --- |
| `APP_URL` | Local origin `http://localhost:3000`; HTTPS origin in production |
| `DATABASE_URL` | Private connection string for the intended fresh Neon database |
| `X_CLIENT_ID` | X Web App client identifier |
| `X_CLIENT_SECRET` | Confidential client secret, server only |
| `X_CALLBACK_URL` | Exactly `APP_URL` followed by `/auth/callback` |
| `OWNER_X_USER_ID` | Numeric permitted X account ID, not its handle |
| `TOKEN_ENCRYPTION_KEY` | Random 32-byte key represented by 64 hexadecimal characters |
| `LLM_API_KEY` | Private OpenAI project key |
| `CRON_SECRET` | Separate random scheduling secret, at least 32 characters |
| `BACKGROUND_ENABLED` | `false` by default; `true` only after approved live verification |

All credentials are required by runtime configuration, including the scheduling secret while automatic work is disabled. Generate secrets with a trusted password manager or cryptographic random generator. Preserve a protected backup of the encryption key.

## X application setup

Configure OAuth 2.0 as a confidential **Web App**, not a native app. Register the exact local callback `http://localhost:3000/auth/callback`. The application requests `tweet.read`, `users.read`, `bookmark.read` and `offline.access`. Obtain the numeric owner ID from authenticated X developer tooling or `users/me`. There is no first-visitor ownership claim.

This differs from the original brainstorming README; that file is intentionally preserved. Configure a separate exact HTTPS callback for hosted operation.

## Validate and install the database

```sh
npm run setup:check
```

This checks presence and selected formats without displaying values or contacting providers. It does not prove credentials work or fully replace runtime validation.

The next command creates stored structures. Confirm the database destination and obtain approval before using a shared or live service:

```sh
npm run db:migrate
```

The installer applies the fresh baseline atomically, records its checksum, and refuses an unversioned database with an existing `users` table. It is not an upgrade tool for the original scaffold. Do not run `schema.sql` manually over an existing database. See [data model](DATA_MODEL.md).

## Start and confirm

```sh
npm run dev
```

Open `http://localhost:3000`, connect the permitted account, and select **Sync from X**. Keep the page open while manual processing runs. Inspect a bookmark before trusting generated details. Follow [user guide](USER_GUIDE.md) and [live acceptance](OPERATIONS.md) for the remaining checks.

For an approved production environment, `npm run build` creates the production output and `npm start` serves it. Building alone does not deploy or install database structures.
