# Security and privacy

## Security model

BookmarkOS admits only the numeric X account configured in `OWNER_X_USER_ID`. It uses OAuth with PKCE, single-use sign-in state, and database-backed sessions. Session cookies are HTTP-only, SameSite=Lax and Secure in production. Sessions expire after 30 days. Server pages and API routes verify the session and owner; a cookie alone grants no access.

X access/refresh tokens and PKCE verifiers use AES-256-GCM encryption. Session tokens and OAuth state are hashed in the database. Browser writes require an exact matching Origin. Inputs pass Zod validation, SQL values are parameterized, and bookmark reads and writes are owner-scoped. Selected operations have database-backed request limits. These controls are not a claim of a completed independent security assessment.

## Information handled

The database stores the account identifier and handle, encrypted X credentials, bookmark text and source metadata, AI-derived details, search vectors, preferences, job state and session records. Classification sends bookmark text and author information to OpenAI. Embedding sends bookmark text or a meaning-search query. An operator must assess provider retention, access and spending settings before release; the application does not override provider policies.

Bookmark text is not treated as AI instructions. Generated links and dates are validated. AI extraction can still be incorrect, so users must review details before relying on them. No raw provider payload, token, database URL or private bookmark text belongs in logs or issue reports.

## Reporting a concern

Contact the repository owner through an existing private channel. If GitHub private vulnerability reporting is enabled for this repository, use that channel. Its availability is not assumed. Do not post exploit details, credentials or personal data in a public issue. There is no published response-time guarantee or bug bounty.

Include the affected version or commit, sanitized reproduction steps, expected and observed behavior, and a safe request/job identifier. Share sensitive evidence only through an agreed private channel.

## Operator obligations

- Keep `.env.local` and hosting settings private; never use `NEXT_PUBLIC_` for secrets.
- Back up the encryption key separately from the database. Replacing it without a recovery plan makes existing encrypted credentials unreadable.
- Restrict database and hosting access. Use HTTPS for the final site.
- Obtain approval before changing credentials, sessions or live records during incident response.
- Review the [release blockers](docs/RELEASE_STATUS.md), including unresolved dependency advisories, before launch.

The repository has no customer account deletion/export workflow, independent penetration-test report, or automatic security-update workflow. These are limitations, not implied capabilities.
