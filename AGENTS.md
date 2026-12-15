# Repository instructions for coding agents

## Scope and source of truth

Read [DOCUMENTATION.md](DOCUMENTATION.md), [release status](docs/RELEASE_STATUS.md), and the relevant implementation before editing. User instructions take precedence. Survey the repository layout, manifests, routes, data model, authentication, tests and operational configuration before material work. Revalidate the map when the workspace may have changed. Search for duplicate implementations before applying a fix.

The original `README.md`, `PLAN.md`, `app/README.md`, `lib/README.md`, and `DESIGN (8).md` are protected brainstorming documents. Do not modify them without explicit permission. Maintain current implementation documentation in `docs/` and `DOCUMENTATION.md`. If the source and brainstorming conflict, describe the consequence and ask the owner when the business behavior differs. Do not silently reinterpret requirements.

## Product and stack

This is a single-owner X bookmark organizer, not a public multi-tenant service. Preserve Next.js App Router, React, strict TypeScript, Tailwind, Neon SQL, Zod and pgvector conventions. There is no ORM. `schema.sql` is the fresh-install baseline; `scripts/migrate.mjs` records its checksum. Do not edit an already-applied baseline as an upgrade mechanism.

`DESIGN (8).md` governs visual direction. Preserve the dark neutral palette, Inter typography, coral accents and existing navigation. Use semantic controls, visible keyboard focus, accessible labels, pending/error/empty states and reduced-motion support. Do not introduce a redesign, new framework or dependency without a demonstrated need and the required approval.

## Safety and consent

- Explain material changes in plain language before acting. Make small, reversible changes within the authorized scope.
- Obtain informed approval before deletions, changes to stored data or its structure, sign-in or permission changes, payments, shared-environment commands, deployment, major dependencies, or history rewrites.
- Never discard uncommitted work, force-push, wipe records, overwrite backups or expose secrets. Publication permission is not deployment permission.
- Do not read or print live secret values. Never commit `.env.local`, recovery archives, provider responses containing private data, browser traces or database exports.
- Do not spawn subagents unless the user or applicable instructions explicitly authorize delegation.
- Do not add emojis to documentation. Stack badges may identify verified technologies; never imply checks or deployment are passing without evidence.

## Implementation invariants

- Every private page and API verifies the database-backed session and configured owner. Middleware is an early redirect, not authorization.
- Scope every bookmark operation to the authenticated user. Never trust an owner ID supplied by the browser.
- Preserve exact-origin checks for browser mutations. Validate untrusted input with shared Zod contracts in `lib/schema.ts`; use parameterized SQL.
- X credentials and PKCE verifiers are encrypted; session and OAuth state values are hashed in storage. Keep privileged configuration on the server.
- Treat bookmark text and AI responses as untrusted. Validate provider output before persistence, preserve unknown fields as null, and never fabricate success or records.
- Preserve manual reviews, role statuses, optimistic version checks, import deduplication, page checkpoints, expiring worker leases and bounded requests.
- Preserve date-only deadlines separately from instants. Use the selected timezone at display and expiry boundaries.
- Fail visibly with safe error codes and identifiers. Never catch and ignore failures, weaken validation to pass checks, or add unexplained type assertions.
- Keep simulated providers exclusively in tests. Never add an authentication bypass to application code.

## Verification and delivery

Use [testing instructions](docs/TESTING.md). Run relevant regression tests for behavior changes; significant changes require `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and the relevant browser workflow. Do not run database installation against a real service without approval. Tests must use isolated data.

For documentation-only edits, verify commands against package scripts, check relative links and ensure claims match code and dated evidence. Do not rerun unrelated suites merely to report activity.

Re-read subtle edits. Report what changed, why, checks actually run and remaining limitations. Distinguish simulated acceptance from live acceptance. Stage named paths; preserve history and unrelated remote files. Never report a push or release as successful without verifying its result.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
