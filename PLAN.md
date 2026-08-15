# Build Plan

## Phase 1 — Sync foundation (week 1)
- [ ] Set up X Developer app (Native App type, OAuth2 PKCE, callback URLs)
- [ ] Implement OAuth2 PKCE flow: auth URL generation, callback handler, token storage
- [ ] Build sync worker: `GET /2/users/:id/bookmarks` with pagination, upsert to `bookmarks` table
- [ ] Add dedup logic on `x_post_id`, handle token refresh on 401

## Phase 2 — Classification pipeline (week 2)
- [ ] LLM classification prompt: categorize into roles/hackathons/tools/resources/unsorted
- [ ] Confidence threshold logic: below-threshold → `unsorted` queue
- [ ] Extraction prompts per category (JSON schema output)
- [ ] Populate `roles`, `hackathons`, `tools`, `resources` tables from classification results

## Phase 3 — Core dashboard (week 3)
- [ ] Dashboard home: deadline radar (upcoming 7 days), recent bookmarks by category
- [ ] Roles page: filterable table + Kanban (status: saved → applied → interviewing → closed)
- [ ] Hackathons page: list view with registration deadline highlights
- [ ] Tools/Resources pages: simple list views with search
- [ ] Manual status update actions for roles (applied, interviewing, etc.)

## Phase 4 — Semantic search (week 4)
- [ ] Embed bookmark text with `text-embedding-3-small`
- [ ] Store embeddings in `embeddings` table
- [ ] Cosine similarity search endpoint (pgvector)
- [ ] Search page UI: natural-language query input, results ranked by similarity

## Phase 5 — Polish (week 5)
- [ ] Weekly digest: email/notification of new saves + upcoming deadlines
- [ ] Auto-archive: move expired opportunities (past deadline) out of main view
- [ ] Eligibility filter: default to 2027 grad year, highlight matching roles
- [ ] Error handling + logging for sync/classification failures

## Next steps

1. Run `npm install` after cloning
2. Copy `.env.example` to `.env.local` and fill in credentials
3. Run `npm run db:migrate` to apply schema to Neon
4. Start with Phase 1: implement OAuth2 flow in `app/api/auth/route.ts`
