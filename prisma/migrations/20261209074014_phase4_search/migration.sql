-- This is an empty migration.-- Full-text search over live listings (built-in Postgres, no extension needed).
-- 'simple' config: no stemming, so Bangla and English words both match as typed.
CREATE INDEX IF NOT EXISTS "Listing_search_idx" ON "Listing"
  USING GIN (to_tsvector('simple', coalesce("title",'') || ' ' || coalesce("brand",'') || ' ' || coalesce("description",'')));
