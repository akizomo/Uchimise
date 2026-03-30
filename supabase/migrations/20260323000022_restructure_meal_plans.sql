-- ============================================================
-- Migration 22: meal_plans 再構成 + meal_plan_entries
-- IA整備 Step 3 — MEAL PLAN DOMAIN
--
-- 現行の meal_plans は recipe_id / planned_date / meal_slot を持つ
-- エントリ型テーブル。これを正規化して：
--   meal_plans        → 週単位のコンテナ
--   meal_plan_entries → 各エントリ
-- に分離する。
-- ============================================================

-- ----------------------------------------------------------
-- Step 1: 既存 meal_plans を meal_plan_entries_old に退避
-- ----------------------------------------------------------
ALTER TABLE meal_plans RENAME TO meal_plan_entries_old;

-- ----------------------------------------------------------
-- Step 2: 新しい meal_plans（週コンテナ）を作成
-- ----------------------------------------------------------
CREATE TABLE meal_plans (
  id                uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start_date   date NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start_date)
);

CREATE INDEX meal_plans_user_id_idx ON meal_plans(user_id);

-- ----------------------------------------------------------
-- Step 3: meal_plan_entries を作成
-- ----------------------------------------------------------
CREATE TABLE meal_plan_entries (
  id              uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  meal_plan_id    uuid NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  recipe_id       uuid NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  date            date NOT NULL,
  meal_slot       meal_slot NOT NULL,
  UNIQUE (meal_plan_id, date, meal_slot)
);

CREATE INDEX meal_plan_entries_plan_id_idx ON meal_plan_entries(meal_plan_id);
CREATE INDEX meal_plan_entries_date_idx    ON meal_plan_entries(meal_plan_id, date);

-- ----------------------------------------------------------
-- Step 4: 既存データを新テーブルに移行
--
-- planned_date から week_start_date（月曜日）を計算して
-- meal_plans コンテナを生成し、エントリを関連付ける。
-- ----------------------------------------------------------

-- 4-a: 週コンテナを生成（user×week の DISTINCT）
INSERT INTO meal_plans (user_id, week_start_date)
SELECT DISTINCT
  user_id,
  date_trunc('week', planned_date::timestamptz)::date AS week_start_date
FROM meal_plan_entries_old
ON CONFLICT (user_id, week_start_date) DO NOTHING;

-- 4-b: エントリを移行
INSERT INTO meal_plan_entries (meal_plan_id, recipe_id, date, meal_slot)
SELECT
  mp.id     AS meal_plan_id,
  old.recipe_id,
  old.planned_date AS date,
  old.meal_slot
FROM meal_plan_entries_old old
JOIN meal_plans mp
  ON mp.user_id         = old.user_id
 AND mp.week_start_date = date_trunc('week', old.planned_date::timestamptz)::date
ON CONFLICT (meal_plan_id, date, meal_slot) DO NOTHING;

-- ----------------------------------------------------------
-- Step 5: 旧テーブルを削除
-- ※ 移行確認後に手動で DROP するか、ここで即座に削除
-- ----------------------------------------------------------
DROP TABLE meal_plan_entries_old;
