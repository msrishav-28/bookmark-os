# BookmarkOS documentation

![Next.js 15](https://img.shields.io/badge/Next.js-15-111111?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql&logoColor=white)

BookmarkOS is a private workspace for one X account. It imports bookmarks, organizes them into roles, hackathons, tools and resources, and helps the owner review details, track applications, find saved ideas and manage deadlines.

This is the entry point for the **implemented application**. The original [README](README.md), [plan](PLAN.md), [app notes](app/README.md) and [library notes](lib/README.md) remain unchanged brainstorming references. Some original setup instructions no longer match the implementation. Use the guides below for operation. [DESIGN (8).md](<DESIGN (8).md>) remains the visual reference.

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

Local verification passed on 3 October 2026: 31 regression tests, a complete browser acceptance workflow, lint, type checks and the production build. Browser tests simulate external providers; they do not establish live X access or AI accuracy. Live credentials, database installation, hosted scheduling and release acceptance remain outstanding. Dependency audit findings also remain open. See [release status](docs/RELEASE_STATUS.md) before deploying.

Stack badges identify technology only. They are not live build, security or deployment status indicators. Exact package versions are recorded in [package-lock.json](package-lock.json).

## Repository layout

```text
app/          Next.js pages and server routes
components/   Interactive forms, navigation and collection views
lib/          Authentication, validation, persistence, jobs and providers
scripts/      Configuration checks and fresh-database installation
tests/        Domain, database, API and browser verification
docs/         Current implementation and operating guides
schema.sql    Fresh-install PostgreSQL baseline
```

The original implementation handover is retained in [HANDOVER.txt](HANDOVER.txt). No licensing terms are introduced by these documents.
