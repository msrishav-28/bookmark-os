# Contributing

Start with [DOCUMENTATION.md](DOCUMENTATION.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and [AGENTS.md](AGENTS.md). The same safety, consent, and data-protection rules apply to human and automated contributors.

## Development workflow

1. Follow [docs/SETUP.md](docs/SETUP.md). Keep development and preview databases separate from production.
2. Read the affected pages, API routes, shared Zod contracts (`lib/schema.ts`), and PostgreSQL schema (`schema.sql`) before editing. Search for duplicate logic first.
3. Make small, reversible changes covering loading, empty, forbidden, conflict, and error states.
4. Add regression tests in `tests/` matching the layer you changed (`domain`, `database`, `api`, `setup`, or `e2e`). Preserve single-owner isolation, manual edit protection, optimistic `version` locking, and lease safety.
5. Run all relevant verification checks from [docs/TESTING.md](docs/TESTING.md) after your final edit and report exact observed scope honestly.
6. Update both user-facing (`docs/USER_GUIDE.md`, `docs/SETUP.md`) and developer-facing (`docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/API.md`, `docs/OPERATIONS.md`, `docs/RELEASE_STATUS.md`) documentation whenever behavior or setup changes. Never edit `app/README.md`, `lib/README.md`, `DESIGN (8).md`, or a local `PLAN.md` without explicit owner permission.
7. Stage explicit named file paths—never commit `.env*`, recovery archives, or build outputs.

## Change boundaries

Discuss new dependencies, public route or env-var renames, schema changes, auth/permission rules, deletions, or deployment changes before implementing them. Never run `schema.sql` to "repair" a populated database.

No hosted CI workflow is shipped in the repository. Local checks do not substitute for live acceptance testing against real Neon, X, and AI credentials.

## Documentation style

- Use plain language in user-facing guides and exact verified symbols/contracts in developer docs.
- Include zero emojis across documentation; use technology badges strictly to identify verified stack pieces.
- Verify every internal file link and command against `package.json` before finishing.
