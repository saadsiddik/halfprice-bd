-- HalfPrice BD: upgrade an existing Phase 3 database to Phase 4 (search & browse).
-- Run this ONCE in phpPgAdmin (cPanel → PostgreSQL / phpPgAdmin → SQL) if you already
-- installed Phase 3. Coming from an older phase? Run the earlier upgrade files first, in order.
-- Fresh installs don't need it: 01-schema.sql already includes it. Safe to run twice.
-- Adds the full-text search index used by the search box and filters (no table changes).
CREATE INDEX IF NOT EXISTS "Listing_search_idx" ON "Listing"
  USING GIN (to_tsvector('simple', coalesce("title",'') || ' ' || coalesce("brand",'') || ' ' || coalesce("description",'')));
