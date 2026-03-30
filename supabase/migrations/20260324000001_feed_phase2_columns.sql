-- ============================================================
-- Migration: Feed Phase 2 columns & RPC update
-- ============================================================

-- Add Phase 2 processing columns to feed_content
ALTER TABLE feed_content
  ADD COLUMN IF NOT EXISTS materials jsonb DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS steps jsonb DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS cook_time_minutes int DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS canonical_url text UNIQUE,
  ADD COLUMN IF NOT EXISTS platform_id text,
  ADD COLUMN IF NOT EXISTS phase2_status text NOT NULL DEFAULT 'pending';

-- Create index for phase2_status
CREATE INDEX IF NOT EXISTS idx_feed_content_phase2_status
  ON feed_content (phase2_status);

-- Update search_feed_by_embedding RPC to include phase2_status filter
CREATE OR REPLACE FUNCTION search_feed_by_embedding(
  query_embedding vector(1536),
  tag_filter text[],
  cursor_time timestamptz,
  result_limit int
)
RETURNS SETOF feed_content
LANGUAGE sql STABLE
AS $$
  SELECT *
  FROM feed_content
  WHERE phase2_status = 'done'
    AND (array_length(tag_filter, 1) IS NULL OR tags && tag_filter)
    AND (cursor_time IS NULL OR published_at < cursor_time)
    AND embedding IS NOT NULL
  ORDER BY embedding <=> query_embedding
  LIMIT result_limit;
$$;
