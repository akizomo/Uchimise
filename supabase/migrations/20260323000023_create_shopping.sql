-- ============================================================
-- Migration 23: shopping_lists + shopping_items
-- IA整備 Step 3 — MEAL PLAN DOMAIN
-- ============================================================

-- ----------------------------------------------------------
-- shopping_lists
-- meal_plan 連動または手動作成の買い物リストコンテナ。
-- ----------------------------------------------------------
CREATE TABLE shopping_lists (
  id              uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  meal_plan_id    uuid REFERENCES meal_plans(id) ON DELETE SET NULL,  -- optional
  generated_at    timestamptz NOT NULL DEFAULT now(),
  note            text
);

CREATE INDEX shopping_lists_user_id_idx     ON shopping_lists(user_id);
CREATE INDEX shopping_lists_meal_plan_idx   ON shopping_lists(meal_plan_id);

-- ----------------------------------------------------------
-- shopping_items
-- 同一食材は amount を合算して1行に統合（アプリ側ロジック）。
-- ----------------------------------------------------------
CREATE TABLE shopping_items (
  id                  uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  list_id             uuid NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
  ingredient_name     text NOT NULL,
  amount              text,
  unit                text,
  category            text,      -- 野菜 / 肉・魚 / 調味料 / 乳製品 / 穀物 / その他
  is_checked          boolean NOT NULL DEFAULT false,
  is_manually_added   boolean NOT NULL DEFAULT false
);

CREATE INDEX shopping_items_list_id_idx ON shopping_items(list_id);
CREATE INDEX shopping_items_checked_idx ON shopping_items(list_id, is_checked);
