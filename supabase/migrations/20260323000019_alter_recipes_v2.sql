-- ============================================================
-- Migration 19: recipes テーブル拡張
-- IA整備 Step 3 — RECIPE DOMAIN
-- ============================================================

-- ----------------------------------------------------------
-- enum 拡張
-- ----------------------------------------------------------

-- source_type に tiktok / web を追加
ALTER TYPE source_type ADD VALUE IF NOT EXISTS 'tiktok';
ALTER TYPE source_type ADD VALUE IF NOT EXISTS 'web';

-- bookmark_status（新規 enum）
CREATE TYPE bookmark_status AS ENUM ('saved', 'want_to_cook', 'cooked');

-- ----------------------------------------------------------
-- recipes: 新カラム追加
-- ----------------------------------------------------------

-- creator FK（Phase 2 で設定。nullable）
ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS creator_id uuid REFERENCES creators(id) ON DELETE SET NULL;

-- serving_size（人数）
ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS serving_size int CHECK (serving_size > 0);

-- bookmark_status（保存状態）
ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS bookmark_status bookmark_status NOT NULL DEFAULT 'saved';

-- mood_tags（あっさり/こってり/簡単/特別感）
ALTER TABLE recipes
  ADD COLUMN IF NOT EXISTS mood_tags text[] NOT NULL DEFAULT '{}';

-- source_url に UNIQUE 制約（重複URL検出のため）
-- ※ 既存データに重複があれば先に解消が必要
ALTER TABLE recipes
  ADD CONSTRAINT recipes_source_url_unique UNIQUE (source_url);

-- ----------------------------------------------------------
-- インデックス追加
-- ----------------------------------------------------------
CREATE INDEX IF NOT EXISTS recipes_creator_id_idx      ON recipes(creator_id);
CREATE INDEX IF NOT EXISTS recipes_bookmark_status_idx ON recipes(user_id, bookmark_status);
CREATE INDEX IF NOT EXISTS recipes_phase_idx           ON recipes(user_id, phase);

-- ----------------------------------------------------------
-- 移行メモ（実装時に手動実行）
-- recipes.extraction_status は extraction_jobs テーブルに移行後、
-- 将来のマイグレーションで DROP COLUMN する。
-- recipes.ingredients jsonb は recipe_ingredients 移行後に DROP。
-- recipes.steps jsonb は recipe_steps 移行後に DROP。
-- ----------------------------------------------------------
