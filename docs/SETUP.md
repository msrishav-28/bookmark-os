# Local setup and configuration

[Documentation index](../DOCUMENTATION.md)

## Requirements

Use Node.js 22 or 24 and npm (`>=22.0.0 <25`). Exact dependencies are locked in `package-lock.json`. Live operation requires a fresh Neon PostgreSQL database with `pgvector`, an X confidential **Web App** with bookmark API access, and an AI API key (Google Gemini free/paid tier, OpenAI, or an OpenAI-compatible endpoint).

Tests run locally without real service credentials. See [testing](TESTING.md).

## Install

```sh
npm ci
```

Copy `.env.example` to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Do not overwrite an existing private configuration or commit `.env.local` to Git.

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
| `LLM_PROVIDER` | `gemini` (free tier available), `openai`, or `openai-compatible` |
| `LLM_API_KEY` | Private API key for the selected AI provider |
| `LLM_BASE_URL` | Required only for `openai-compatible` (for example OpenRouter or local Ollama) |
| `LLM_CLASSIFICATION_MODEL` | Optional override (defaults: `gemini-2.5-flash-lite` or `gpt-4o-mini`) |
| `LLM_EMBEDDING_MODEL` | Optional override (defaults: `gemini-embedding-001` at 1536 dims or `text-embedding-3-small`) |
| `LLM_EMBEDDINGS_ENABLED` | `true` by default; set `false` for chat-only endpoints without embeddings |
| `CRON_SECRET` | Separate random scheduling secret, at least 32 characters |
| `BACKGROUND_ENABLED` | `false` by default; `true` only after approved live verification |

Note on AI privacy: Google AI Studio's free Gemini tier terms allow Google to use submitted prompts to improve products unless you enable paid billing (or operate in EEA/UK). OpenAI's paid API does not train on API data by default.

## X application setup

Configure OAuth 2.0 as a confidential **Web App**, not a native app. Register the exact local callback `http://localhost:3000/auth/callback`. Request `tweet.read`, `users.read`, `bookmark.read` and `offline.access`. Obtain your numeric `OWNER_X_USER_ID` from X developer tooling or `users/me`.

## Validate and install the database

```sh
npm run setup:check
```

Confirm the database destination and run the fresh-database installer:

```sh
npm run db:migrate
```

The installer applies [schema.sql](../schema.sql) atomically inside an advisory-locked transaction, records its SHA-256 checksum, and refuses an unversioned database that already has `users`. See [data model](DATA_MODEL.md).

## Start and confirm

```sh
npm run dev
```

Open `http://localhost:3000`, connect your X account, and click **Sync from X**. For production builds, run `npm run build` and `npm start`.
