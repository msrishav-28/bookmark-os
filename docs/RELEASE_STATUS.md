# Release status and known limitations

[Documentation index](../DOCUMENTATION.md)

Status recorded on **3 October 2026**. This is an implementation and verification record, not a production launch announcement.

## Implemented and locally verified

- Single-owner X sign-in, encrypted credentials and database-backed sessions.
- Resumable imports, deduplication, validated AI organization and search indexing.
- Role table/board, hackathon/tool/resource collections and manual review.
- Semantic and keyword search, archive/restore, timezone and graduation-year settings.
- In-app weekly summary, processing history, retry controls and disabled-by-default daily scheduling.
- 31 regression tests, a complete simulated browser workflow, lint, type checks and production build passed.

The sign-out privacy-header interaction, Node setup-script imports, reviewed-unsorted counts and preservation of classification errors after indexing were corrected and verified during local delivery. Original brainstorming Markdown files were preserved.

## Release blockers

| Outstanding item | Completion evidence required |
| --- | --- |
| Real service configuration | Private settings validated and live provider connections confirmed |
| Fresh database installation | Approved destination and successful version-1 installation |
| Live X and AI acceptance | Actual account import, reviewed extraction accuracy and functioning search |
| Hosted daily processing | Approved deployment and observed scheduled run |
| Recovery readiness | Protected key backup and successful separate-database restore drill |
| Dependency advisories | Approved targeted updates, fresh audit and relevant checks passing |

The dependency audit reported advisories affecting Vitest 3 and Next.js's nested PostCSS package. Proposed updates to the test runner and nested parser have not been applied; approval was pending. Do not describe the dependency audit as clean. Reassess current advisory details with `npm audit` before selecting and approving a fix; this document does not assert severity or exploitability beyond the recorded finding.

## Product limits

This is a personal workspace, not a multi-user service. The weekly summary is in-app, not email. There is no permanent deletion/export interface, separate queue service, automatic security-update workflow or external monitoring integration. No CI workflow is included.

X controls which historical bookmarks its API exposes. The application cannot guarantee a complete historical import. AI may misclassify content or infer incorrect facts despite structural validation. Graduation-year signals are conservative text matches. Large libraries can require several processing runs. Provider calls can repeat after a crash; exactly-once billing is not guaranteed.

No production credentials, live records, hosted resources or secret settings are included in the repository. GitHub publication alone must not be reported as a completed live deployment.
