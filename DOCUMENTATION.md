# BookmarkOS documentation

![Next.js 16](https://img.shields.io/badge/Next.js-16-111111?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon_pgvector-4169E1?logo=postgresql&logoColor=white)
![AI](https://img.shields.io/badge/AI-Gemini_%7C_OpenAI_%7C_Compatible-FF6363)

BookmarkOS is a private, self-hosted workspace for one X account. It imports bookmarks incrementally, organizes them into roles, hackathons, tools, and resources using a pluggable AI provider (Google Gemini, OpenAI, or compatible endpoints), indexes them for full-text and meaning search, and lets the owner review details, track applications, export data, and delete or archive bookmarks.

This index separates **user-facing guides** (setting up accounts and using the workspace) from **developer and operator documentation** (architecture, database schema, HTTP contracts, testing, and deployment). Original reference notes in [app/README.md](app/README.md), [lib/README.md](lib/README.md), and [DESIGN (8).md](DESIGN%20%288%29.md) remain untouched.

## User documentation

| Need | Audience | Guide |
| --- | --- | --- |
| Create accounts, generate keys, configure environment, and start the app | Owners & Self-Hosters | [Setup Guide](docs/SETUP.md) |
| Sync bookmarks, track roles/hackathons/tools/resources, search, export, and troubleshoot | Everyday Owners | [User Guide](docs/USER_GUIDE.md) |
| Understand what data is stored, what goes to AI, and how credentials stay protected | Owners & Reviewers | [Security & Privacy](SECURITY.md) |

## Developer and operator documentation

| Need | Audience | Guide |
| --- | --- | --- |
| Understand Next.js routing, auth flow, sync leases, AI adapters, and boundaries | Engineers | [Architecture](docs/ARCHITECTURE.md) |
| Inspect tables, entity relationships, indexes, `bookmark_details` view, and SQL rules | Engineers | [Data Model](docs/DATA_MODEL.md) |
| Read route contracts, Zod inputs, rate limits, HTTP statuses, and error codes | Engineers | [API Reference](docs/API.md) |
| Run unit, SQL (`PGlite`), API, setup, and Playwright browser E2E suites | Engineers | [Testing](docs/TESTING.md) |
| Deploy to Vercel + Neon, configure scheduled runs, troubleshoot, and test backups | Operators | [Operations](docs/OPERATIONS.md) |
| Check verified local checks, pre-launch live gates, and product boundaries | Owners & Operators | [Release Status](docs/RELEASE_STATUS.md) |
| Follow repository conventions, safe change rules, and coding agent rules | Contributors | [Contributing](CONTRIBUTING.md) & [Agent Rules](AGENTS.md) |

## Current delivery status

Local verification passed on 20 December 2026: `0` npm security vulnerabilities, lint clean, strict TypeScript checks passing, `39` automated Vitest tests passing, Next.js 16 production build succeeding, and the Playwright Edge browser workflow passing. Browser and SQL tests simulate Neon transport, X API, and AI providers; they do not establish live X access, live Neon installation, or live AI quota/accuracy. Review [Release Status](docs/RELEASE_STATUS.md) before production use.

Stack badges identify technology only. Exact package versions are recorded in [package-lock.json](package-lock.json).

## Repository layout

```text
app/          Next.js 16 App Router pages and API route handlers
components/   Client UI views, command palette, editors, role board, settings
lib/          Session auth, Zod contracts, PostgreSQL queries, jobs, X client, AI providers
scripts/      Environment validation and advisory-locked database installer
tests/        Domain, PGlite SQL, API route, setup, and Playwright browser E2E tests
docs/         User-facing and developer-facing documentation
proxy.ts      Early session cookie redirect and cache-control headers
schema.sql    Fresh-install PostgreSQL baseline
```

The original implementation handover note is retained in [HANDOVER.txt](HANDOVER.txt).
