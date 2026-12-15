-- Fresh-install baseline. Applied once by scripts/migrate.mjs, never on an existing unversioned database.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE users (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 x_user_id TEXT UNIQUE NOT NULL, handle TEXT NOT NULL,
 access_token TEXT NOT NULL, refresh_token TEXT NOT NULL, token_expires_at TIMESTAMPTZ NOT NULL,
 timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata' CHECK (char_length(timezone) BETWEEN 1 AND 100),
 graduation_year INTEGER NOT NULL DEFAULT 2027 CHECK (graduation_year BETWEEN 2000 AND 2100),
 last_synced_at TIMESTAMPTZ, processing_lease UUID, lease_until TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE sessions (
 token_hash TEXT PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);
CREATE TABLE oauth_states (
 state_hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL
);
CREATE TABLE bookmarks (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, x_post_id TEXT NOT NULL, raw_json JSONB NOT NULL,
 author_handle TEXT, text TEXT NOT NULL DEFAULT '', media_urls TEXT[] NOT NULL DEFAULT '{}',
 quoted_text TEXT, quoted_author TEXT,
 search_tsv TSVECTOR GENERATED ALWAYS AS (
   to_tsvector('simple', coalesce(author_handle,'') || ' ' || coalesce(quoted_author,'') || ' ' || text || ' ' || coalesce(quoted_text,''))
 ) STORED,
 published_at TIMESTAMPTZ, imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 category TEXT CHECK (category IN ('roles','hackathons','tools','resources','unsorted')),
 confidence_score DOUBLE PRECISION CHECK (confidence_score BETWEEN 0 AND 1),
 manual_override BOOLEAN NOT NULL DEFAULT FALSE, archived_at TIMESTAMPTZ, keep_active BOOLEAN NOT NULL DEFAULT FALSE,
 classification_state TEXT NOT NULL DEFAULT 'pending' CHECK (classification_state IN ('pending','complete','failed')),
 embedding_state TEXT NOT NULL DEFAULT 'pending' CHECK (embedding_state IN ('pending','complete','failed','skipped')),
 classification_attempts INTEGER NOT NULL DEFAULT 0, embedding_attempts INTEGER NOT NULL DEFAULT 0,
 retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_error TEXT,
 content_hash TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(user_id,x_post_id)
);
CREATE INDEX bookmarks_owner_category_idx ON bookmarks(user_id,category,imported_at DESC,id DESC);
CREATE INDEX bookmarks_processing_idx ON bookmarks(user_id,classification_state,embedding_state,retry_at);
CREATE INDEX bookmarks_search_tsv_idx ON bookmarks USING GIN(search_tsv);
CREATE TABLE roles (
 bookmark_id BIGINT PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE, company TEXT, title TEXT, location TEXT, remote BOOLEAN,
 stipend TEXT, eligibility TEXT, apply_link TEXT, deadline TEXT, poster_handle TEXT,
 status TEXT NOT NULL DEFAULT 'saved' CHECK (status IN ('saved','applied','interviewing','closed'))
);
CREATE TABLE hackathons (
 bookmark_id BIGINT PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE, event_name TEXT,
 mode TEXT CHECK (mode IN ('online','offline','hybrid')), reg_deadline TEXT, event_dates TEXT[],
 prize TEXT, team_size INTEGER CHECK (team_size > 0), link TEXT
);
CREATE TABLE tools (
 bookmark_id BIGINT PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE, name TEXT,
 pricing_model TEXT CHECK (pricing_model IN ('free','freemium','paid','open_source','trial')), url TEXT, one_line_desc TEXT
);
CREATE TABLE resources (
 bookmark_id BIGINT PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE, topic_tags TEXT[],
 type TEXT CHECK (type IN ('thread','article','repo','video','other')),
 skill_level TEXT CHECK (skill_level IN ('beginner','intermediate','advanced'))
);
CREATE TABLE embeddings (
 bookmark_id BIGINT PRIMARY KEY REFERENCES bookmarks(id) ON DELETE CASCADE, vector vector(1536) NOT NULL, content_hash TEXT NOT NULL, model TEXT NOT NULL
);
CREATE TABLE jobs (
 id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 phase TEXT NOT NULL CHECK (phase IN ('sync','classify','embed','complete')),
 state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','running','waiting','failed','complete')),
 mode TEXT NOT NULL DEFAULT 'incremental' CHECK (mode IN ('incremental','full')),
 cursor TEXT, imported INTEGER NOT NULL DEFAULT 0, processed INTEGER NOT NULL DEFAULT 0,
 skipped INTEGER NOT NULL DEFAULT 0, failures INTEGER NOT NULL DEFAULT 0, last_error TEXT, next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX jobs_one_active_per_user ON jobs(user_id) WHERE state IN ('pending','running','waiting');
CREATE INDEX jobs_history_idx ON jobs(user_id,created_at DESC);
CREATE TABLE ai_cache (
 cache_key TEXT PRIMARY KEY, result JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ai_cache_created_idx ON ai_cache(created_at);
CREATE TABLE request_limits (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, window_start TIMESTAMPTZ NOT NULL,
 count INTEGER NOT NULL, PRIMARY KEY(user_id,kind,window_start)
);
CREATE VIEW bookmark_details AS
 SELECT b.id::text, b.user_id, b.x_post_id, b.text, b.author_handle, b.media_urls, b.quoted_text, b.quoted_author,
 b.category, b.confidence_score, b.imported_at::text, b.published_at::text, b.manual_override, b.archived_at::text,
 b.keep_active, b.classification_state, b.embedding_state, b.last_error, b.version,
 CASE WHEN b.category='roles' THEN COALESCE(r.status,'saved') ELSE 'saved' END AS status,
 CASE WHEN b.category='roles' THEN to_jsonb(r)-'bookmark_id'-'status' END AS roles,
 CASE WHEN b.category='hackathons' THEN to_jsonb(h)-'bookmark_id' END AS hackathons,
 CASE WHEN b.category='tools' THEN to_jsonb(t)-'bookmark_id' END AS tools,
 CASE WHEN b.category='resources' THEN to_jsonb(s)-'bookmark_id' END AS resources,
 CASE WHEN b.category='roles' THEN r.deadline WHEN b.category='hackathons' THEN h.reg_deadline END AS deadline,
 b.archived_at IS NOT NULL OR (NOT b.keep_active AND (
   (b.category='roles' AND r.status='closed') OR (
     (b.category='hackathons' OR (b.category='roles' AND COALESCE(r.status,'saved')='saved')) AND
     CASE
       WHEN b.category='roles' AND r.deadline ~ '^\d{4}-\d{2}-\d{2}$'
         THEN r.deadline < to_char(NOW() AT TIME ZONE u.timezone,'YYYY-MM-DD')
       WHEN b.category='roles' AND r.deadline ~ '^\d{4}-\d{2}-\d{2}T'
         THEN r.deadline::timestamptz < NOW()
       WHEN b.category='hackathons' AND h.reg_deadline ~ '^\d{4}-\d{2}-\d{2}$'
         THEN h.reg_deadline < to_char(NOW() AT TIME ZONE u.timezone,'YYYY-MM-DD')
       WHEN b.category='hackathons' AND h.reg_deadline ~ '^\d{4}-\d{2}-\d{2}T'
         THEN h.reg_deadline::timestamptz < NOW()
       ELSE FALSE
     END
   )
 )) IS TRUE AS is_archived
 FROM bookmarks b JOIN users u ON u.id=b.user_id
 LEFT JOIN roles r ON r.bookmark_id=b.id LEFT JOIN hackathons h ON h.bookmark_id=b.id
 LEFT JOIN tools t ON t.bookmark_id=b.id LEFT JOIN resources s ON s.bookmark_id=b.id;
