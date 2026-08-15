# App directory structure

```
app/
├── api/
│   ├── auth/
│   │   ├── route.ts        # OAuth2 PKCE: generate auth URL, handle callback
│   ├── sync/
│   │   ├── route.ts        # GET /2/users/:id/bookmarks, upsert to DB
│   ├── classify/
│   │   └── route.ts        # LLM classification + extraction
│   └── search/
│       └── route.ts        # Semantic search endpoint
├── auth/
│   └── callback/
│       └── route.ts        # OAuth2 callback handler
├── dashboard/
│   ├── page.tsx            # Main dashboard (deadline radar, recent bookmarks)
│   ├── roles/
│   │   └── page.tsx        # Roles view (filterable, Kanban)
│   ├── hackathons/
│   │   └── page.tsx        # Hackathons view
│   ├── tools/
│   │   └── page.tsx        # Tools view
│   ├── resources/
│   │   └── page.tsx        # Resources view
│   └── search/
│       └── page.tsx        # Semantic search page
├── layout.tsx              # Root layout
└── page.tsx                # Landing page (redirect to dashboard or auth)
```
