-- Raw SQL Migration: pg_trgm, tsvector search index, and Rating range check

-- 1. Enable pg_trgm extension for typo-tolerant trigram search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Add search_vector tsvector column to Media and index it with GIN
ALTER TABLE "Media" ADD COLUMN IF NOT EXISTS "search_vector" tsvector;

CREATE INDEX IF NOT EXISTS "media_search_vector_idx" ON "Media" USING GIN ("search_vector");

-- 3. Add trigram indexes for fuzzy/prefix matching on titles and aliases
CREATE INDEX IF NOT EXISTS "media_title_trgm_idx" ON "Media" USING GIN ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "media_alias_trgm_idx" ON "MediaAlias" USING GIN ("alias" gin_trgm_ops);

-- 4. Enforce rating values between 1 and 5
ALTER TABLE "Rating" ADD CONSTRAINT "rating_value_check" CHECK (value BETWEEN 1 AND 5);
