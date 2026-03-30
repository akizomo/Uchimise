-- ============================================================
-- Migration 21: extraction_jobs
-- IA整備 Step 3 — RECIPE DOMAIN
-- recipes.extraction_status から抽出ジョブ管理を分離
-- ============================================================

CREATE TYPE extraction_job_status AS ENUM ('pending', 'processing', 'done', 'failed');
CREATE TYPE extraction_phase      AS ENUM ('phase1', 'phase2');

CREATE TABLE extraction_jobs (
  id              uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipe_id       uuid NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  phase           extraction_phase NOT NULL,
  status          extraction_job_status NOT NULL DEFAULT 'pending',
  error_code      text,      -- private_post / no_caption / quota_exceeded / llm_error
  attempts        int NOT NULL DEFAULT 0,
  started_at      timestamptz,
  completed_at    timestamptz
);

CREATE INDEX extraction_jobs_recipe_id_idx ON extraction_jobs(recipe_id);
CREATE INDEX extraction_jobs_status_idx    ON extraction_jobs(status) WHERE status IN ('pending', 'processing');

-- 既存レシピから extraction_jobs レコードを生成（移行）
-- extraction_status='done'  → phase2/done として記録
-- extraction_status='failed'→ phase2/failed として記録
-- extraction_status='pending' → スキップ（未処理なので新規ジョブとして扱う）
INSERT INTO extraction_jobs (recipe_id, phase, status)
SELECT
  id,
  'phase2'::extraction_phase,
  CASE extraction_status
    WHEN 'done'   THEN 'done'::extraction_job_status
    WHEN 'failed' THEN 'failed'::extraction_job_status
  END
FROM recipes
WHERE extraction_status IN ('done', 'failed');
