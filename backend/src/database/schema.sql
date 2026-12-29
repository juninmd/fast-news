CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS news_articles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  guid TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  content TEXT,
  summary TEXT,
  url TEXT NOT NULL,
  source TEXT NOT NULL,
  category TEXT NOT NULL,
  company TEXT,
  published_at TIMESTAMPTZ,
  image_url TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  embedding vector(768),
  sentiment FLOAT DEFAULT 0,
  importance_score FLOAT DEFAULT 0.5,
  fake_news_score FLOAT DEFAULT NULL,         -- 1 (credível) a 10 (muito suspeito)
  political_bias TEXT DEFAULT NULL,           -- 'neutral' | 'left' | 'far_left' | 'right' | 'far_right'
  is_militant BOOLEAN DEFAULT FALSE,          -- post de cunho militante/panfletário
  has_incoherence BOOLEAN DEFAULT FALSE,      -- contém informações incoerentes/contraditórias
  credibility_flags TEXT[] DEFAULT '{}',      -- flags: 'fake_news', 'lie', 'hypocrisy', 'incoherence', etc.
  credibility_reasoning TEXT DEFAULT NULL
);

-- NULLS LAST must match the app's ORDER BY exactly, or Postgres falls back to a
-- full seq scan + sort instead of using this index (measured: 6.6s vs 3ms on prod).
-- Guarded: an unconditional DROP+CREATE re-rebuilds this index (5.7s over 234k
-- rows) on every single boot, which pushed migrate()'s 15s query_timeout past
-- its limit under load and crash-looped the app (prod incident). Only rebuild
-- when the live definition doesn't already match.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE indexname = 'idx_articles_published_at'
          AND indexdef ILIKE '%NULLS LAST%'
    ) THEN
        DROP INDEX IF EXISTS idx_articles_published_at;
        CREATE INDEX idx_articles_published_at ON news_articles(published_at DESC NULLS LAST);
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_articles_category ON news_articles(category);
CREATE INDEX IF NOT EXISTS idx_articles_company ON news_articles(company);
-- idx_articles_embedding: created below, after the embedding model migration.

-- Source feeds management
CREATE TABLE IF NOT EXISTS source_feeds (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  url TEXT NOT NULL UNIQUE,
  category VARCHAR(50),
  company VARCHAR(50),
  is_active BOOLEAN DEFAULT true,
  last_fetched TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feeds_category ON source_feeds(category);
CREATE INDEX IF NOT EXISTS idx_feeds_company ON source_feeds(company);
CREATE INDEX IF NOT EXISTS idx_feeds_active ON source_feeds(is_active);

-- Tracked topics (e.g., "Guerra EUA vs Irã", "Petróleo")
CREATE TABLE IF NOT EXISTS tracked_topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  keywords TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AI analyses per topic (daily snapshots + on-demand)
CREATE TABLE IF NOT EXISTS ai_analyses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID REFERENCES tracked_topics(id) ON DELETE CASCADE,
  analysis_type TEXT NOT NULL, -- 'daily', 'impact', 'prediction', 'financial'
  content TEXT NOT NULL,
  embedding vector(768),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analyses_topic ON ai_analyses(topic_id, created_at DESC);

-- Accumulated knowledge/insights (learned over time)
CREATE TABLE IF NOT EXISTS knowledge_insights (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic TEXT NOT NULL,
  insight TEXT NOT NULL,
  evidence_article_ids UUID[] DEFAULT '{}',
  confidence FLOAT DEFAULT 0.5,
  embedding vector(768),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_insights_topic ON knowledge_insights(topic);

-- Embedding model swap (2026-12-29): Gemini -> embeddinggemma. Both have 768 dims
-- but different vector spaces, so old and new vectors must never share a column.
-- The old column is kept as embedding_gemini and `embedding` starts empty; the
-- runEmbeddingsBackfill runner refills it. The ivfflat index marks a table that
-- still has Gemini vectors: once it is gone the block does nothing.
-- Rollback, per table: DROP INDEX <idx>; ALTER TABLE <t> DROP COLUMN embedding;
-- ALTER TABLE <t> RENAME COLUMN embedding_gemini TO embedding; then deploy the
-- previous image, which recreates the ivfflat index.
DO $$
DECLARE
    item RECORD;
BEGIN
    FOR item IN
        SELECT tablename, indexname FROM pg_indexes
        WHERE schemaname = current_schema()
          AND indexname IN ('idx_articles_embedding', 'idx_analyses_embedding', 'idx_insights_embedding')
          AND indexdef LIKE '%USING ivfflat%'
    LOOP
        EXECUTE format('DROP INDEX %I', item.indexname);
        EXECUTE format('ALTER TABLE %I RENAME COLUMN embedding TO embedding_gemini', item.tablename);
        EXECUTE format('ALTER TABLE %I ADD COLUMN embedding vector(768)', item.tablename);
    END LOOP;
END $$;

-- hnsw, not ivfflat: ivfflat picks its lists from the rows present at creation,
-- so an index created on an empty column has useless centroids forever.
CREATE INDEX IF NOT EXISTS idx_articles_embedding ON news_articles
  USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_analyses_embedding ON ai_analyses
  USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_insights_embedding ON knowledge_insights
  USING hnsw (embedding vector_cosine_ops);

-- Financial opportunities detected from news
CREATE TABLE IF NOT EXISTS financial_opportunities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  article_id UUID REFERENCES news_articles(id) ON DELETE SET NULL,
  analysis_id UUID REFERENCES ai_analyses(id) ON DELETE SET NULL,
  asset TEXT NOT NULL,
  asset_type TEXT NOT NULL, -- 'stock', 'commodity', 'crypto', 'forex', 'etf'
  direction TEXT NOT NULL, -- 'buy', 'sell', 'watch'
  reasoning TEXT NOT NULL,
  confidence FLOAT NOT NULL,
  time_horizon TEXT NOT NULL, -- 'short', 'medium', 'long'
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_financial_created ON financial_opportunities(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_financial_active ON financial_opportunities(is_active);

-- Story clusters: groups of related articles covering the same evolving news story
CREATE TABLE IF NOT EXISTS news_stories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  summary TEXT,
  category TEXT NOT NULL,
  status TEXT DEFAULT 'active', -- 'active', 'resolved', 'archived'
  impact_level TEXT DEFAULT 'medium', -- 'low', 'medium', 'high', 'critical'
  world_impact TEXT, -- LLM-generated world impact summary
  financial_signal TEXT, -- 'bullish', 'bearish', 'neutral'
  affected_assets TEXT[], -- tickers/assets affected
  first_seen_at TIMESTAMPTZ DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ DEFAULT NOW(),
  article_count INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_stories_category ON news_stories(category);
CREATE INDEX IF NOT EXISTS idx_stories_updated ON news_stories(last_updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_stories_status ON news_stories(status);

-- Many-to-many: articles belonging to a story
CREATE TABLE IF NOT EXISTS story_articles (
  story_id UUID REFERENCES news_stories(id) ON DELETE CASCADE,
  article_id UUID REFERENCES news_articles(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'update', -- 'origin', 'update', 'reaction', 'resolution'
  added_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (story_id, article_id)
);

CREATE INDEX IF NOT EXISTS idx_story_articles_story ON story_articles(story_id, added_at DESC);
CREATE INDEX IF NOT EXISTS idx_story_articles_article ON story_articles(article_id);

-- Pairwise article similarity edges for the graph
CREATE TABLE IF NOT EXISTS article_relations (
  article_a UUID REFERENCES news_articles(id) ON DELETE CASCADE,
  article_b UUID REFERENCES news_articles(id) ON DELETE CASCADE,
  similarity FLOAT NOT NULL,
  relation_type TEXT DEFAULT 'similar', -- 'similar', 'continuation', 'reaction', 'contradiction'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (article_a, article_b)
);

CREATE INDEX IF NOT EXISTS idx_relations_a ON article_relations(article_a, similarity DESC);
CREATE INDEX IF NOT EXISTS idx_relations_b ON article_relations(article_b, similarity DESC);

ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS telegram_sent_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS credibility_reasoning TEXT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS relevance_score SMALLINT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS telegram_skipped_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS relevance_reasoning TEXT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS is_spam_or_promo BOOLEAN DEFAULT FALSE;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS should_post_telegram BOOLEAN DEFAULT TRUE;
-- Per-article editorial theme (LLM-classified), separate from `category`
-- which is the static source/feed classification and also carries the
-- 'fact_check' sentinel (see editions/select.ts isFactCheck) and the
-- excludedCategories exact-match list (EDITION_EXCLUDED_CATEGORIES) — both
-- would break if `category` were repurposed. NULL means not yet classified
-- (falls back to `category` at read time).
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS theme_category TEXT DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_articles_theme_category ON news_articles(theme_category);

DROP INDEX IF EXISTS idx_articles_telegram_unsent;
CREATE INDEX IF NOT EXISTS idx_articles_telegram_unsent ON news_articles(created_at DESC) WHERE telegram_sent_at IS NULL AND telegram_skipped_at IS NULL;

DROP INDEX IF EXISTS idx_articles_unsent_credible;
CREATE INDEX IF NOT EXISTS idx_articles_unsent_credible ON news_articles(published_at DESC) WHERE telegram_sent_at IS NULL AND telegram_skipped_at IS NULL AND fake_news_score IS NOT NULL AND fake_news_score <= 6;
CREATE INDEX IF NOT EXISTS idx_articles_url ON news_articles(url);
CREATE INDEX IF NOT EXISTS idx_articles_fake_news ON news_articles(fake_news_score) WHERE fake_news_score IS NOT NULL;

CREATE TABLE IF NOT EXISTS story_timeline (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  story_id UUID REFERENCES news_stories(id) ON DELETE CASCADE,
  article_id UUID REFERENCES news_articles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL, -- 'new_development', 'contradiction', 'resolution', 'escalation', 'impact_update'
  headline TEXT NOT NULL,
  what_changed TEXT, -- LLM diff: what's new vs previous state
  occurred_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_timeline_story ON story_timeline(story_id, occurred_at ASC);

INSERT INTO tracked_topics (name, description, keywords) VALUES
  ('Guerra EUA vs Irã', 'Conflito geopolítico entre Estados Unidos e Irã', ARRAY['eua', 'irã', 'iran', 'guerra', 'conflito', 'oriente médio', 'sanções', 'nuclear']),
  ('Petróleo e Energia', 'Mercado de petróleo, gás e energia global', ARRAY['petróleo', 'oil', 'opep', 'brent', 'wti', 'energia', 'gás', 'combustível']),
  ('Política Brasileira', 'Cenário político no Brasil', ARRAY['lula', 'congresso', 'stf', 'política', 'governo', 'brasil', 'câmara', 'senado']),
  ('Economia Global', 'Tendências econômicas mundiais e mercados', ARRAY['economia', 'inflação', 'juros', 'fed', 'dólar', 'recessão', 'pib', 'mercado']),
  ('Inteligência Artificial', 'Avanços e impactos da IA', ARRAY['inteligência artificial', 'ia', 'chatgpt', 'openai', 'gemini', 'llm', 'machine learning']),
  ('Engenharia de Software', 'Arquitetura, sistemas distribuídos e boas práticas', ARRAY['microservices', 'kubernetes', 'docker', 'arquitetura', 'backend', 'frontend', 'distributed systems', 'engineering']),
  ('Open Source', 'Projetos e comunidades open source', ARRAY['open source', 'rust', 'golang', 'typescript', 'linux', 'nodejs', 'github', 'contribuição']),
  ('Segurança', 'Cibersegurança, vulnerabilidades e privacidade', ARRAY['segurança', 'vulnerability', 'cve', 'hack', 'privacy', 'exploit', 'breach', 'zero-day']),
  ('Startups & VC', 'Ecossistema de startups e venture capital', ARRAY['startup', 'funding', 'series a', 'ipo', 'venture capital', 'unicorn', 'vc'])
ON CONFLICT DO NOTHING;

-- Daily newspaper editions (O Fio): one row per edition, guards against double posting.
-- Rollback: DROP TABLE IF EXISTS news_editions; DROP INDEX IF EXISTS idx_articles_created_at;
CREATE TABLE IF NOT EXISTS news_editions (
    id           SERIAL PRIMARY KEY,
    edition_key  TEXT NOT NULL UNIQUE,
    kind         TEXT NOT NULL CHECK (kind IN ('manha', 'meiodia', 'tarde', 'noite', 'especial')),
    window_start TIMESTAMPTZ NOT NULL,
    window_end   TIMESTAMPTZ NOT NULL,
    claimed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at      TIMESTAMPTZ,
    payload      JSONB
);
CREATE INDEX IF NOT EXISTS idx_articles_created_at ON news_articles(created_at);

-- Immutable editorial snapshots are separate from legacy Telegram delivery
-- rows so publication retries can reuse a generated edition without rerunning AI.
CREATE TABLE IF NOT EXISTS edition_snapshots (
    edition_key TEXT PRIMARY KEY,
    schema_version SMALLINT NOT NULL,
    template_version SMALLINT NOT NULL,
    checksum CHAR(64) NOT NULL,
    snapshot JSONB NOT NULL,
    generation_status TEXT NOT NULL DEFAULT 'ready'
        CHECK (generation_status IN ('ready', 'degraded')),
    publication_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (publication_status IN ('pending', 'published', 'failed')),
    publication_url TEXT,
    published_commit TEXT,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_edition_snapshots_publication
    ON edition_snapshots(publication_status, updated_at);

-- The allowed kinds grew over time ('manha' → +tarde → +meiodia → +especial).
-- The old ladder guarded each step by the *next* constraint's name, so a
-- database already at check5 but missing check4 re-ran the 3-value step and
-- failed to validate 'meiodia' rows — crash-looping bootstrap on every boot
-- (prod incident: "news_editions_kind_check3 ... violated by some row").
-- One block converges any prior state to check5 and drops the intermediate
-- names, which exist only on databases that followed the old ladder.
-- Rollback: DROP CONSTRAINT news_editions_kind_check5 and recreate the
--           four-value check for 'manha', 'meiodia', 'tarde', 'noite'.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'news_editions'::regclass
          AND conname = 'news_editions_kind_check5'
    ) THEN
        BEGIN
            ALTER TABLE news_editions ADD CONSTRAINT news_editions_kind_check5
                CHECK (kind IN ('manha', 'meiodia', 'tarde', 'noite', 'especial'));
        EXCEPTION WHEN duplicate_object THEN
            NULL;
        END;
    END IF;
    ALTER TABLE news_editions DROP CONSTRAINT IF EXISTS news_editions_kind_check;
    ALTER TABLE news_editions DROP CONSTRAINT IF EXISTS news_editions_kind_check3;
    ALTER TABLE news_editions DROP CONSTRAINT IF EXISTS news_editions_kind_check4;
END $$;

-- Same story, different outlets: near-duplicate articles are kept and grouped
-- into news_stories instead of being dropped at ingestion.
-- canonical_url lets exact-duplicate detection ignore tracking params.
-- Rollback: ALTER TABLE news_articles DROP COLUMN canonical_url;
--           ALTER TABLE news_stories DROP COLUMN source_count, DROP COLUMN image_url;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS canonical_url TEXT DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_articles_canonical_url ON news_articles(canonical_url) WHERE canonical_url IS NOT NULL;
ALTER TABLE news_stories ADD COLUMN IF NOT EXISTS source_count INT DEFAULT 0;
ALTER TABLE news_stories ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT NULL;

-- Source health: failures are counted per feed and a failing feed is
-- quarantined with exponential backoff instead of being fetched every run.
-- Rollback: ALTER TABLE source_feeds DROP COLUMN consecutive_failures, DROP COLUMN total_failures,
--   DROP COLUMN last_error, DROP COLUMN last_success_at, DROP COLUMN last_failure_at,
--   DROP COLUMN quarantined_until, DROP COLUMN prompt_hint;
--   ALTER TABLE news_articles DROP COLUMN is_ai; DROP TABLE article_translations;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS consecutive_failures INT DEFAULT 0;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS total_failures INT DEFAULT 0;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS last_error TEXT DEFAULT NULL;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS last_success_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS last_failure_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS quarantined_until TIMESTAMPTZ DEFAULT NULL;
-- Editorial hint appended to the (already existing) relevance prompt for this
-- feed's articles: no extra LLM call, just a sharper criterion per source.
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS prompt_hint TEXT DEFAULT NULL;

-- "Only AI" view: keyword classification at ingestion, no LLM involved.
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS is_ai BOOLEAN DEFAULT NULL;
-- Web Push subscriptions (one row per browser endpoint).
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
-- 'app' = main PWA (top stories); 'edition' = O Fio site (new editions).
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'app';
-- Optional {sections, keywords}: NULL means every edition. Rollback: DROP COLUMN filters.
ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS filters JSONB DEFAULT NULL;
-- Articles already pushed, so a re-run never notifies twice.
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS push_sent_at TIMESTAMPTZ DEFAULT NULL;

-- Keyset paging of /api/news: (published_at, id) with a stable tiebreak.
CREATE INDEX IF NOT EXISTS idx_articles_feed_cursor ON news_articles(published_at DESC NULLS LAST, id DESC);
CREATE INDEX IF NOT EXISTS idx_articles_is_ai ON news_articles(published_at DESC NULLS LAST) WHERE is_ai = TRUE;

-- Translated titles/summaries, cached forever so an article is translated at most once per language.
CREATE TABLE IF NOT EXISTS article_translations (
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  lang TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (article_id, lang)
);

-- Video + gallery of an article, filled at ingestion (Media RSS, enclosures, <video>, YouTube/Vimeo embeds, og:video).
-- `video_url` is the best playable video; `media` is the full [{type,url,provider,embedUrl,thumbnail,...}] list.
-- Rollback: ALTER TABLE news_articles DROP COLUMN video_url, DROP COLUMN media;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS video_url TEXT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS media JSONB DEFAULT NULL;

-- Editorial details parsed from the feed item (or the article page when the feed has none).
-- Rollback: ALTER TABLE news_articles DROP COLUMN author, DROP COLUMN tags, DROP COLUMN comments_url, DROP COLUMN language, DROP COLUMN word_count;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS author TEXT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS comments_url TEXT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS language TEXT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS word_count INTEGER DEFAULT NULL;

-- Conditional GET validators of the last good fetch: an unchanged feed answers 304 and is not re-parsed.
-- Rollback: ALTER TABLE source_feeds DROP COLUMN etag, DROP COLUMN last_modified;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS etag TEXT DEFAULT NULL;
ALTER TABLE source_feeds ADD COLUMN IF NOT EXISTS last_modified TEXT DEFAULT NULL;

-- Publisher key (outlet.ts). Story source counts use it instead of the feed title, so an outlet with
-- several section feeds counts once. Existing rows are filled by the ingestion backfill; until then
-- queries fall back to `source` via COALESCE(outlet, source).
-- Rollback: ALTER TABLE news_articles DROP COLUMN outlet;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS outlet TEXT DEFAULT NULL;
CREATE INDEX IF NOT EXISTS idx_articles_outlet_missing ON news_articles(created_at DESC) WHERE outlet IS NULL;

-- Community engagement (Hacker News points, Reddit votes and comment counts),
-- refreshed each time ingestion sees the item again. Feeds edition ranking.
-- Rollback: ALTER TABLE news_articles DROP COLUMN engagement_score, DROP COLUMN engagement_comments;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS engagement_score INT DEFAULT NULL;
ALTER TABLE news_articles ADD COLUMN IF NOT EXISTS engagement_comments INT DEFAULT NULL;

-- Default sources the reader removed. syncDefaultFeeds re-inserts missing defaults on every boot,
-- so without this record a removed source came back with the next deploy.
-- Rollback: DROP TABLE removed_feeds;
CREATE TABLE IF NOT EXISTS removed_feeds (
  url TEXT PRIMARY KEY,
  removed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
