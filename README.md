# BookmarkOS

![Next.js 16](https://img.shields.io/badge/Next.js-16-111111?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon_pgvector-4169E1?logo=postgresql&logoColor=white)
![AI](https://img.shields.io/badge/AI-Gemini_%7C_OpenAI_%7C_Compatible-FF6363)

BookmarkOS is an open-source, self-hosted private workspace for one X (Twitter) account. It syncs your saved posts incrementally, extracts structured details into **Roles**, **Hackathons**, **Tools**, and **Resources**, tracks application states and deadlines, supports hybrid full-text and meaning search, and lets you export or delete records anytime.

> **Protected brainstorming reference:** The original planning draft remains preserved in [PLAN.md](PLAN.md). For current implementation details, use this README and [DOCUMENTATION.md](DOCUMENTATION.md).

## Architecture at a glance

```mermaid
flowchart LR
  Owner[Owner Browser] --> Proxy[proxy.ts Session Check + Security Headers]
  Proxy --> Pages[Next.js 16 App Router Pages & APIs]
  Pages --> DB[(Neon PostgreSQL + pgvector + tsvector)]
  Pages --> X[X API v2 OAuth2 PKCE + Bookmarks]
  Pages --> AI[Pluggable AI: Gemini / OpenAI / Compatible]
  Cron[Authenticated Scheduler] --> Pages
```

## Processing lifecycle

```mermaid
flowchart TD
  Start[Sync from X / Process pending] --> Lease{Acquire 180s Account Lease}
  Lease --> Sync[Sync X Page + Note Tweets + Quoted Posts]
  Sync --> Checkpoint[Commit Posts + Cursor + Stop Early if Unchanged]
  Checkpoint --> Classify[Classify 5-Item Micro-Batch + Zod Validation]
  Classify --> Confidence{Confidence >= 0.7?}
  Confidence -- Yes --> Category[Save Role / Hackathon / Tool / Resource]
  Confidence -- No --> Review[Queue in Needs Review]
  Category --> Embed[Generate 1536-dim Vector Embedding]
  Review --> Embed
  Embed --> Complete[Complete + Housekeeping]
```

## Key capabilities

- **Single-owner X OAuth 2.0 PKCE**: Verifies granted scopes and exact numeric `OWNER_X_USER_ID`, encrypts tokens with AES-256-GCM, and hashes session/state values in PostgreSQL.
- **Incremental and full X sync**: Fetches `note_tweet` long posts and quoted posts (`referenced_tweets`), skips individual unavailable tweets on partial pages, and stops early when incremental sync reaches already-imported posts.
- **Pluggable AI providers**: Works with **Google Gemini** (free tier available via Google AI Studio), **OpenAI**, or any **OpenAI-compatible** endpoint (`LLM_BASE_URL`), backed by a 30-day `ai_cache`.
- **Hybrid search**: Built-in PostgreSQL `tsvector` full-text search (free, works without AI) alongside `pgvector` cosine-similarity meaning search.
- **Pipeline, review, and data ownership**: Role status table/board, automatic deadline and `closed`-role archiving, optimistic version conflict checks, `Cmd/Ctrl+K` quick-command palette, JSON/CSV library export, and permanent per-bookmark deletion.

## Quick start (clone and run locally)

1. **Prerequisites**: Node.js `>=22.0.0 <25`, npm, a fresh [Neon](https://neon.tech) PostgreSQL database (`vector` extension enabled), an X Developer **Web App** (OAuth 2.0 confidential client), and a Gemini or OpenAI API key.
2. **Install dependencies**:

   ```sh
   git clone <your-fork-or-repo-url>
   cd bookmark-os
   npm ci
   ```

3. **Configure environment** (copy `.env.example` to `.env.local` — never commit `.env.local`):

   ```powershell
   Copy-Item .env.example .env.local
   ```

   Set `APP_URL=http://localhost:3000`, `X_CALLBACK_URL=http://localhost:3000/auth/callback`, `DATABASE_URL`, `X_CLIENT_ID`, `X_CLIENT_SECRET`, `OWNER_X_USER_ID`, `TOKEN_ENCRYPTION_KEY` (64 hex chars), `CRON_SECRET` (32+ chars), `LLM_PROVIDER` (`gemini`, `openai`, or `openai-compatible`), and `LLM_API_KEY`.

4. **Validate config and install the database schema**:

   ```sh
   npm run setup:check
   npm run db:migrate
   ```

5. **Run locally**:

   ```sh
   npm run dev
   ```

   Open `http://localhost:3000`, connect your X account, and click **Sync from X**.

6. **Deploy to Vercel + Neon**: See [Operations](docs/OPERATIONS.md) and [Setup](docs/SETUP.md) for production HTTPS settings, Vercel scheduling, backup drills, and live acceptance steps.

## Verification

Run local verification without live credentials (unit/DB/API tests use in-memory PGlite; Playwright E2E uses an isolated fixture server on port `3100`):

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

On Windows with Microsoft Edge:

```powershell
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e
```

## Documentation map

- [DOCUMENTATION.md](DOCUMENTATION.md) — Implementation documentation index
- [docs/SETUP.md](docs/SETUP.md) — Local and environment configuration
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System design and job pipeline
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md) — PostgreSQL schema and invariants
- [docs/API.md](docs/API.md) — HTTP route contracts
- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — Workspace walkthrough
- [docs/TESTING.md](docs/TESTING.md) — Test suites and isolation model
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — Deployment, scheduling, and recovery
- [docs/RELEASE_STATUS.md](docs/RELEASE_STATUS.md) — Verified checks and pre-launch checklist
- [SECURITY.md](SECURITY.md) — Security model and reporting
