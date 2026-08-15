-- Enable pgvector extension for semantic search
CREATE EXTENSION IF NOT EXISTS vector;

-- Main bookmarks table (raw + classified)
CREATE TABLE bookmarks (
    id SERIAL PRIMARY KEY,
    x_post_id TEXT UNIQUE NOT NULL,
    raw_json JSONB NOT NULL,
    author_handle TEXT,
    text TEXT,
    media_urls TEXT[],
    bookmarked_at TIMESTAMPTZ NOT NULL,
    category TEXT CHECK (category IN ('roles', 'hackathons', 'tools', 'resources', 'unsorted')),
    confidence_score FLOAT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for dedup and category filtering
CREATE INDEX idx_bookmarks_x_post_id ON bookmarks(x_post_id);
CREATE INDEX idx_bookmarks_category ON bookmarks(category);

-- Roles table (internships, jobs, openings)
CREATE TABLE roles (
    bookmark_id INTEGER PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE,
    company TEXT,
    title TEXT,
    location TEXT,
    remote BOOLEAN,
    stipend TEXT,
    eligibility TEXT,  -- e.g., "2026/2027 grads only"
    apply_link TEXT,
    deadline TIMESTAMPTZ,
    status TEXT CHECK (status IN ('saved', 'applied', 'interviewing', 'closed')) DEFAULT 'saved',
    poster_handle TEXT
);

-- Hackathons table
CREATE TABLE hackathons (
    bookmark_id INTEGER PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE,
    event_name TEXT,
    mode TEXT CHECK (mode IN ('online', 'offline', 'hybrid')),
    reg_deadline TIMESTAMPTZ,
    event_dates TIMESTAMPTZ[],
    prize TEXT,
    team_size INTEGER,
    link TEXT
);

-- Tools table
CREATE TABLE tools (
    bookmark_id INTEGER PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE,
    name TEXT,
    pricing_model TEXT,  -- e.g., "free", "freemium", "paid"
    url TEXT,
    one_line_desc TEXT
);

-- Resources table
CREATE TABLE resources (
    bookmark_id INTEGER PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE,
    topic_tags TEXT[],
    type TEXT CHECK (type IN ('thread', 'article', 'repo', 'video', 'other')),
    skill_level TEXT CHECK (skill_level IN ('beginner', 'intermediate', 'advanced'))
);

-- Embeddings table for semantic search
CREATE TABLE embeddings (
    bookmark_id INTEGER PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE,
    vector vector(1536)  -- for text-embedding-3-small
);

-- Index for cosine similarity search
CREATE INDEX idx_embeddings_vector ON embeddings USING ivfflat (vector vector_cosine_ops) WITH (lists = 100);

-- View: upcoming deadlines (next 30 days)
CREATE VIEW upcoming_deadlines AS
SELECT 
    b.id,
    b.text,
    b.category,
    COALESCE(r.deadline, h.reg_deadline) AS deadline,
    CASE 
        WHEN b.category = 'roles' THEN r.company
        WHEN b.category = 'hackathons' THEN h.event_name
    END AS entity
FROM bookmarks b
LEFT JOIN roles r ON b.id = r.bookmark_id
LEFT JOIN hackathons h ON b.id = h.bookmark_id
WHERE COALESCE(r.deadline, h.reg_deadline) IS NOT NULL
  AND COALESCE(r.deadline, h.reg_deadline) > NOW()
  AND COALESCE(r.deadline, h.reg_deadline) < NOW() + INTERVAL '30 days';

-- View: expired opportunities (for auto-archive)
CREATE VIEW expired_opportunities AS
SELECT 
    b.id,
    b.text,
    b.category,
    COALESCE(r.deadline, h.reg_deadline) AS deadline
FROM bookmarks b
LEFT JOIN roles r ON b.id = r.bookmark_id
LEFT JOIN hackathons h ON b.id = h.bookmark_id
WHERE COALESCE(r.deadline, h.reg_deadline) IS NOT NULL
  AND COALESCE(r.deadline, h.reg_deadline) < NOW();
