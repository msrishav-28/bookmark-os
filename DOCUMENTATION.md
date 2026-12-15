# BookmarkOS documentation

![Next.js 16](https://img.shields.io/badge/Next.js-16-111111?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon_pgvector-4169E1?logo=postgresql&logoColor=white)

BookmarkOS is a private, self-hosted workspace for one X account. It imports bookmarks incrementally, organizes them into roles, hackathons, tools and resources using a pluggable AI provider (Google Gemini, OpenAI, or compatible endpoints), indexes them for full-text and meaning search, and lets the owner review details, track applications, export data, and delete or archive bookmarks.

This is the entry point for the **implemented application**. The original [plan](PLAN.md), [app notes](app/README.md) and [library notes](lib/README.md) remain unchanged brainstorming references, and [DESIGN (8).md](<DESIGN (8).md>) remains the visual reference. Use the guides below for current operation.

## Guides

| Need | Read |
| --- | --- |
| Install and configure locally | [Setup](docs/SETUP.md) |
| Use the workspace | [User guide](docs/USER_GUIDE.md) |
| Understand the moving parts | [Architecture](docs/ARCHITECTURE.md) |
| Understand stored information | [Data model](docs/DATA_MODEL.md) |
| Understand request contracts | [API reference](docs/API.md) |
| Verify a change | [Testing](docs/TESTING.md) |
| Release, diagnose and recover | [Operations](docs/OPERATIONS.md) |
| Understand verified scope and remaining work | [Release status](docs/RELEASE_STATUS.md) |
| Contribute safely | [Contributing](CONTRIBUTING.md) |
| Work as a coding agent | [Agent instructions](AGENTS.md) |
| Handle sensitive information | [Security](SECURITY.md) |

## Current delivery status

Local verification passed on 15 December 2026: 39 automated unit/database/API/setup tests, the full Edge browser acceptance workflow, lint, strict type checks, the production Next.js 16 build, and `npm audit` (0 vulnerabilities). Browser tests simulate Neon transport, X and OpenAI; they do not establish live X access, live Neon installation or AI factual accuracy. See [release status](docs/RELEASE_STATUS.md) before deploying.

Stack badges identify technology only. Exact package versions are recorded in [package-lock.json](package-lock.json).

## Repository layout

```text
app/          Next.js 16 pages and server routes
components/   Interactive forms, command palette, navigation and collection views
lib/          Authentication, validation, persistence, jobs, X client and AI providers
scripts/      Configuration checks and fresh-database installation
tests/        Domain, database, API, setup and browser verification
docs/         Current implementation and operating guides
proxy.ts      Early session cookie redirect and cache-control headers
schema.sql    Fresh-install PostgreSQL baseline
```

The original implementation handover is retained in [HANDOVER.txt](HANDOVER.txt).
