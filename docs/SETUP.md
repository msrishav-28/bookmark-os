# Setup and configuration guide

[Documentation index](../DOCUMENTATION.md) | [User guide](USER_GUIDE.md) | [Operations](OPERATIONS.md)

Follow this guide to prepare accounts, generate secrets, configure environment variables, initialize Neon PostgreSQL, and start BookmarkOS locally or in production.

```mermaid
flowchart LR
  Accounts[1. Create Neon, X Web App & AI Keys] --> Env[2. Fill .env.local or Hosting Vars]
  Env --> Check[3. npm run setup:check]
  Check --> DB[4. npm run db:migrate]
  DB --> Start[5. npm run dev / Vercel Deploy]
```

---

## Part 1: Accounts and keys you need

No live cloud accounts are needed to run the offline automated test suite. To connect a real X account and run BookmarkOS live, prepare these three services:

### 1. Neon PostgreSQL database

- Create a [Neon](https://neon.tech) project and a **fresh, empty** database (Neon enables `pgvector` support cleanly on standard Postgres databases).
- Copy the pooled/direct connection string into `DATABASE_URL`.
- **Keep development, staging, and production databases separate.** Never run `npm run db:migrate` against a populated database that already holds tables outside BookmarkOS.

### 2. X (Twitter) Developer Web App

- In the X Developer Portal, configure OAuth 2.0 as a confidential **Web App** (not a native/SPA public client).
- Add the exact callback URL matching your environment:
  - Local: `http://localhost:3000/auth/callback`
  - Production: `https://your-domain.example/auth/callback`
- Enable scopes: `tweet.read`, `users.read`, `bookmark.read`, and `offline.access`.
- Note your **Client ID** (`X_CLIENT_ID`), **Client Secret** (`X_CLIENT_SECRET`), and your numeric X user ID (`OWNER_X_USER_ID`, digits only—not your `@handle`).

### 3. AI provider key (Gemini free tier, OpenAI, or compatible)

Choose one provider in `LLM_PROVIDER`:

| Provider (`LLM_PROVIDER`) | Default classification model | Default embedding model | Notes |
| --- | --- | --- | --- |
| `gemini` *(recommended starter)* | `gemini-2.5-flash-lite` | `gemini-embedding-001` (1536 dims) | Free tier available via Google AI Studio. Free-tier prompts may be used by Google unless paid billing is enabled (or in EEA/UK). |
| `openai` | `gpt-4o-mini` | `text-embedding-3-small` (1536 dims) | Paid API data is not used for training by default. |
| `openai-compatible` | `gpt-4o-mini` | `text-embedding-3-small` | Requires `LLM_BASE_URL` (e.g., OpenRouter, local Ollama). Set `LLM_EMBEDDINGS_ENABLED=false` if your endpoint only provides chat completions. |

### 4. Generate your two private app secrets

Run this twice in any terminal with Node installed—once for `TOKEN_ENCRYPTION_KEY` (must be 64 hex chars = 32 bytes) and once for `CRON_SECRET` (32+ chars):

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Never reuse the same value for both keys, and never commit `.env.local` to Git.

---

## Part 2: Local developer installation

### Requirements

- Node.js `22` or `24` (`>=22.0.0 <25` in [package.json](../package.json); exact dependency versions locked in [package-lock.json](../package-lock.json)).

### Install and create `.env.local`

```sh
git clone https://github.com/msrishav-28/bookmark-os.git
cd bookmark-os
npm ci
```

Copy `.env.example` to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Populate `.env.local` using the reference below without committing it.

### Validate configuration and install the database baseline

```sh
npm run setup:check
```

After confirming `DATABASE_URL` points to the intended fresh Neon database:

```sh
npm run db:migrate
```

[scripts/migrate.mjs](../scripts/migrate.mjs) acquires an advisory transaction lock, installs [schema.sql](../schema.sql), records its SHA-256 checksum in `schema_versions`, and refuses an unversioned database that already has a `users` table.

### Start locally

```sh
npm run dev
```

Open `http://localhost:3000`, click **Connect your X account**, and select **Sync from X**. For a local production server test, run `npm run build` followed by `npm start`.

---

## Environment variable reference

| Variable | Required | Purpose and constraints |
| --- | --- | --- |
| `APP_URL` | Yes | Local `http://localhost:3000`; strictly `https://...` in production |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (`postgresql://...`) |
| `X_CLIENT_ID` | Yes | X Web App OAuth 2.0 Client ID |
| `X_CLIENT_SECRET` | Yes | X Web App OAuth 2.0 Client Secret (server-only) |
| `X_CALLBACK_URL` | Yes | Must equal `APP_URL` + `/auth/callback` |
| `OWNER_X_USER_ID` | Yes | Numeric X user ID permitted to sign in (`^\d+$`) |
| `TOKEN_ENCRYPTION_KEY` | Yes | 64 hexadecimal characters (`^[a-fA-F0-9]{64}$`) for AES-256-GCM token/verifier encryption |
| `LLM_PROVIDER` | Optional (`openai` default) | `gemini`, `openai`, or `openai-compatible` |
| `LLM_API_KEY` | Yes | API key for the chosen provider |
| `LLM_BASE_URL` | If `openai-compatible` | `http://` or `https://` endpoint URL without embedded credentials |
| `LLM_CLASSIFICATION_MODEL` | Optional | Override default classification model |
| `LLM_EMBEDDING_MODEL` | Optional | Override default 1536-dim embedding model |
| `LLM_EMBEDDINGS_ENABLED` | Optional (`true` default) | `true` or `false`; disables vector generation & meaning search while keeping full-text search active |
| `CRON_SECRET` | Yes | Independent secret (`32+` characters) protecting `/api/cron` |
| `BACKGROUND_ENABLED` | Optional (`false` default) | `true` or `false`; keep `false` until live X/AI/Neon acceptance passes |
