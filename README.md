# BookmarkOS

A personal smart bookmark manager for X (Twitter) that syncs your bookmarks and classifies them into a structured opportunity pipeline: roles, hackathons, tools, and resources.

## Features

- **OAuth2 sync** with X API (PKCE flow)
- **Automatic classification** into 4 categories with confidence scores
- **Structured extraction** of deadlines, eligibility, and metadata
- **Deadline radar** — upcoming 7-day view across roles and hackathons
- **Status Kanban** — track applications from saved → applied → interviewing → closed
- **Semantic search** — natural-language queries over all bookmarks (pgvector)
- **Auto-archive** — expired opportunities drop out of main view

## Stack

- **Frontend**: Next.js 15 (App Router), TypeScript, Tailwind CSS
- **Backend**: Next.js API routes, server actions
- **Database**: Neon Postgres with `pgvector` extension
- **AI**: LLM classification + embeddings (`text-embedding-3-small`)
- **Deployment**: Vercel (frontend), Neon (DB), cron worker (Vercel cron or external)

## Quick start

```bash
# 1. Clone and install
git clone https://github.com/msrishav-28/bookmark-os.git
cd bookmark-os
npm install

# 2. Copy .env.example to .env.local and fill in:
# - X API credentials (Client ID, Secret, callback)
# - Neon database URL
# - LLM API key (for classification + embeddings)

# 3. Run migrations
npx prisma migrate dev

# 4. Start dev server
npm run dev
```

## Database schema

See `schema.sql` for the full Neon Postgres schema with `pgvector` setup.

## Project structure

```
bookmark-os/
├── app/                    # Next.js app router
│   ├── api/                # API routes (auth, sync, classification)
│   ├── dashboard/          # Main dashboard pages
│   ├── auth/               # OAuth callback handling
│   └── layout.tsx
├── components/             # React components
├── lib/                    # Utilities (X API client, LLM client, db)
├── prisma/                 # Prisma schema (optional, or use raw SQL)
├── schema.sql              # Neon Postgres schema
├── .env.example            # Environment variables template
└── README.md
```

## X API setup

1. Go to `console.x.com` and create a new app
2. Set app type to **Native App** (not Web App) to avoid PKCE errors
3. Enable OAuth 2.0, set callback to `http://localhost:8080/callback` (dev) and your production URL
4. Request scopes: `tweet.read`, `users.read`, `bookmark.read`, `offline.access`
5. Add your Client ID and Secret to `.env.local`

## Cost estimate

- X API reads: ~$0.001 per bookmark (owned data rate)
- Neon: free tier sufficient for solo use
- Vercel: hobby tier free
- LLM: fractions of a cent per bookmark for classification + embeddings

---

Built for personal use — one account, zero maintenance, real value.
