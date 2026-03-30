-- ============================================================
-- Migration 24: cooking_records 拡張 + cooking_sessions
-- IA整備 Step 3 — COOKING DOMAIN
-- ============================================================

-- ----------------------------------------------------------
-- cooking_records: 新カラム追加
-- ----------------------------------------------------------
ALTER TABLE cooking_records
  ADD COLUMN IF NOT EXISTS photo_url        text,
  ADD COLUMN IF NOT EXISTS rating           int CHECK (rating BETWEEN 1 AND 5),
  ADD COLUMN IF NOT EXISTS would_make_again boolean;

-- ----------------------------------------------------------
-- cooking_sessions
-- 調理モード中の進行状態を永続化。
-- アプリ切り替え時にステップ進捗を保持するため。
-- ※ UXリサーチ後に必要性を再判断。不要なら DROP する。
-- ----------------------------------------------------------
CREATE TABLE cooking_sessions (
  id                    uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  cooking_record_id     uuid NOT NULL UNIQUE REFERENCES cooking_records(id) ON DELETE CASCADE,
  current_step_order    int NOT NULL DEFAULT 0,
  started_at            timestamptz NOT NULL DEFAULT now(),
  timer_state           jsonb        -- {stepId: uuid, remainMs: int}
);

CREATE INDEX cooking_sessions_record_id_idx ON cooking_sessions(cooking_record_id);
