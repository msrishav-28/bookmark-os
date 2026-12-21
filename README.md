# BookmarkOS

![Next.js 16](https://img.shields.io/badge/Next.js-16-111111?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon_pgvector-4169E1?logo=postgresql&logoColor=white)
![AI](https://img.shields.io/badge/AI-Gemini_%7C_OpenAI_%7C_Compatible-FF6363)

![BookmarkOS preview thumbnail](docs/assets/thumbnail.png)

BookmarkOS is an open-source, self-hosted private workspace for one X (Twitter) account. It syncs saved bookmarks incrementally, extracts structured details into **Roles**, **Hackathons**, **Tools**, and **Resources**, tracks application states and deadlines, supports hybrid keyword and meaning search, and lets you export or delete records anytime.

---

## Documentation at a glance

BookmarkOS maintains two clear documentation tracks from one index in [DOCUMENTATION.md](DOCUMENTATION.md):

| Audience | What you will find | Start here |
| --- | --- | --- |
| **Users & Self-Hosters** | Accounts to create, workspace walkthrough, search modes, roles pipeline, exports, and everyday FAQ | [User Guide](docs/USER_GUIDE.md) & [Setup Guide](docs/SETUP.md) |
| **Developers & Operators** | Architecture, PostgreSQL schema, API contracts, local test suite, Vercel + Neon deploy, and security model | [Architecture](docs/ARCHITECTURE.md) & [Data Model](docs/DATA_MODEL.md) |

---

## How it works

```mermaid
flowchart LR
  Owner[Owner Browser] --> Proxy[proxy.ts Session Check + Security Headers]
  Proxy --> Pages[Next.js 16 App Router Pages & APIs]
  Pages --> DB[(Neon PostgreSQL + pgvector + tsvector)]
  Pages --> X[X API v2 OAuth2 PKCE + Bookmarks]
  Pages --> AI[Pluggable AI: Gemini / OpenAI / Compatible]
  Cron[Authenticated Scheduler] --> Pages
```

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

- **Single-owner X OAuth 2.0 PKCE**: Verifies granted X permissions (`tweet.read`, `users.read`, `bookmark.read`, `offline.access`) and exact numeric `OWNER_X_USER_ID`, encrypts tokens with AES-256-GCM, and stores SHA-256 hashes for sessions and OAuth states.
- **Incremental and full X sync**: Fetches `note_tweet` long posts and quoted posts (`referenced_tweets`), skips individual unavailable tweets on partial pages, and stops early when incremental sync reaches already-saved unchanged posts.
- **Pluggable AI providers**: Supports **Google Gemini** (`gemini-2.5-flash-lite` + `gemini-embedding-001`, with a free tier available via Google AI Studio), **OpenAI**, or any **OpenAI-compatible** endpoint (`LLM_BASE_URL`), backed by a 30-day `ai_cache`.
- **Hybrid search**: Combines free built-in PostgreSQL `tsvector` full-text search (works even without AI embeddings) with `pgvector` semantic meaning search (`<= 0.72` cosine distance threshold).
- **Pipeline, review, and ownership**: Track role applications across Table and Board views, auto-archive `closed` roles and expired deadlines in your timezone, launch actions from `Cmd+K` / `Ctrl+K`, download formula-safe JSON/CSV backups, or delete bookmarks permanently inside BookmarkOS.

---

## For users (quick cloud or local launch)

1. **Gather your accounts** (all support free starter tiers except X API quota limits):
   - A fresh [Neon](https://neon.tech) PostgreSQL database (with `pgvector` included).
   - An X Developer **Web App** with your numeric account ID.
   - A Google Gemini API key (free tier available in Google AI Studio) or an OpenAI API key.
2. **Deploy or run locally**: Follow the step-by-step account checklist in [docs/SETUP.md](docs/SETUP.md) and hosting checklist in [docs/OPERATIONS.md](docs/OPERATIONS.md).
3. **Connect and organize**: Open the workspace, click **Connect your X account**, run **Sync from X**, review uncertain items in **Needs Review**, and search anytime with `Cmd+K` / `Ctrl+K`. Read [docs/USER_GUIDE.md](docs/USER_GUIDE.md) for every workspace workflow.

---

## For developers (clone and run locally)

### 1. Prerequisites and install

Use Node.js `>=22.0.0 <25` and npm:

```sh
git clone https://github.com/msrishav-28/bookmark-os.git
cd bookmark-os
npm ci
```

### 2. Configure `.env.local`

Copy the template without committing secrets:

```powershell
Copy-Item .env.example .env.local
```

Set `APP_URL=http://localhost:3000`, `X_CALLBACK_URL=http://localhost:3000/auth/callback`, `DATABASE_URL`, `X_CLIENT_ID`, `X_CLIENT_SECRET`, `OWNER_X_USER_ID`, `TOKEN_ENCRYPTION_KEY` (64 hex characters), `CRON_SECRET` (32+ characters), `LLM_PROVIDER` (`gemini`, `openai`, or `openai-compatible`), and `LLM_API_KEY`. Full details are in [docs/SETUP.md](docs/SETUP.md).

### 3. Validate config, install database schema, and start

```sh
npm run setup:check
npm run db:migrate
npm run dev
```

### 4. Verify locally (no live credentials required)

Unit, PostgreSQL SQL (`PGlite`), and route tests run isolated in memory, and Playwright runs an isolated server on port `3100`:

```sh
npm audit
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

---

## Complete documentation map

### User documentation

- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — Workspace walkthrough, roles tracking, search modes, exports, shortcuts, and FAQ
- [docs/SETUP.md](docs/SETUP.md) — Accounts, keys, `.env.local` template, and first-run checklist

### Developer and operator documentation

- [DOCUMENTATION.md](DOCUMENTATION.md) — Master documentation index
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System design, job leases, AI adapters, and boundaries
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md) — Entity diagram, PostgreSQL schema, indexes, and invariants
- [docs/API.md](docs/API.md) — Authenticated HTTP routes, Zod inputs, rate limits, and error codes
- [docs/TESTING.md](docs/TESTING.md) — Test suites, PGlite isolation, and browser E2E harness
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — Vercel + Neon deployment, scheduling, troubleshooting, and backup drills
- [docs/RELEASE_STATUS.md](docs/RELEASE_STATUS.md) — Verified checks, live launch gates, and known limits
- [CONTRIBUTING.md](CONTRIBUTING.md) — Contribution workflow and change boundaries
- [SECURITY.md](SECURITY.md) — Security model, privacy boundaries, and vulnerability reporting
