# Contributing

Start with [DOCUMENTATION.md](DOCUMENTATION.md) and [AGENTS.md](AGENTS.md). The same data protection and approval rules apply to human and automated contributions.

## Development workflow

1. Follow [setup](docs/SETUP.md). Keep development and preview databases separate from production.
2. Read the affected pages, routes, shared contracts and SQL before editing. Search for similar behavior elsewhere.
3. Make the smallest complete change. Include loading, empty, forbidden and error behavior where relevant.
4. Add a regression test for a bug fix. Preserve ownership, manual reviews, version conflict handling and retry behavior.
5. Run the [relevant checks](docs/TESTING.md). Record failures and limitations honestly.
6. Update current documentation when behavior, setup or operation changes. Preserve the original brainstorming Markdown files unless their owner explicitly authorizes edits.
7. Commit only named, reviewed paths. Describe the user-visible outcome, validation and risks in the review description.

## Change boundaries

Discuss major libraries, public URL changes, authentication, data structure changes, deletion and deployment before implementation. Do not bundle framework upgrades or unrelated cleanup into a fix. Do not use a fresh-database reset as an upgrade or repair strategy.

No CI workflow is currently included. Local results do not substitute for a live acceptance check or a security audit. Dependency findings are listed in [release status](docs/RELEASE_STATUS.md).

## Documentation style

Use plain language, no emojis, and accurate links to source files. Use badges sparingly to identify the stack. Keep operational instructions current; do not claim a service, automation, support channel or license exists unless it actually does.
