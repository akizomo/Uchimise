-- ============================================================
-- Migration 20: recipe_ingredients / substitutions / recipe_steps
-- IA整備 Step 3 — RECIPE DOMAIN（jsonb 正規化）
-- ============================================================

-- ----------------------------------------------------------
-- recipe_ingredients
-- recipes.ingredients jsonb を正規化。
-- substitutions の親テーブル。
-- ----------------------------------------------------------
CREATE TABLE recipe_ingredients (
  id          uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipe_id   uuid NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  name        text NOT NULL,
  amount      text,                           -- Phase 1 では null の可能性あり
  unit        text,
  "order"     int NOT NULL DEFAULT 0,
  is_optional boolean NOT NULL DEFAULT false
);

CREATE INDEX recipe_ingredients_recipe_id_idx ON recipe_ingredients(recipe_id, "order");

-- ----------------------------------------------------------
-- substitutions
-- 特定食材に対する代替案。AI 生成 or ユーザー追加。
-- ----------------------------------------------------------
CREATE TYPE substitution_source AS ENUM ('ai_generated', 'manual');

CREATE TABLE substitutions (
  id              uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  ingredient_id   uuid NOT NULL REFERENCES recipe_ingredients(id) ON DELETE CASCADE,
  alt_name        text NOT NULL,
  impact_note     text,                       -- 味・食感への影響（optional）
  source          substitution_source NOT NULL DEFAULT 'ai_generated'
);

CREATE INDEX substitutions_ingredient_id_idx ON substitutions(ingredient_id);

-- ----------------------------------------------------------
-- recipe_steps
-- recipes.steps jsonb を正規化。
-- ステップタイマー・コツ表示の基盤。
-- ----------------------------------------------------------
CREATE TABLE recipe_steps (
  id                  uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipe_id           uuid NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  "order"             int NOT NULL,
  text                text NOT NULL,
  duration_minutes    int CHECK (duration_minutes > 0),   -- タイマー用（optional）
  tip                 text                                -- 調理コツ（optional）
);

CREATE INDEX recipe_steps_recipe_id_idx ON recipe_steps(recipe_id, "order");

-- ----------------------------------------------------------
-- jsonb → 正規化テーブルへのデータ移行
-- Phase 2 済みレシピのみ対象。Phase 1 はそのまま。
-- ----------------------------------------------------------
INSERT INTO recipe_ingredients (recipe_id, name, amount, unit, "order", is_optional)
SELECT
  r.id                                          AS recipe_id,
  (elem->>'name')::text                         AS name,
  NULLIF(elem->>'amount', '')                   AS amount,
  NULLIF(elem->>'unit', '')                     AS unit,
  (row_number() OVER (PARTITION BY r.id ORDER BY ordinality))::int - 1 AS "order",
  false                                         AS is_optional
FROM recipes r,
     jsonb_array_elements(r.ingredients) WITH ORDINALITY AS t(elem, ordinality)
WHERE jsonb_array_length(r.ingredients) > 0
  AND (elem->>'name') IS NOT NULL
  AND (elem->>'name') <> '';

INSERT INTO recipe_steps (recipe_id, "order", text)
SELECT
  r.id                                          AS recipe_id,
  (elem->>'order')::int                         AS "order",
  (elem->>'text')::text                         AS text
FROM recipes r,
     jsonb_array_elements(r.steps) AS t(elem)
WHERE jsonb_array_length(r.steps) > 0
  AND (elem->>'text') IS NOT NULL
  AND (elem->>'text') <> '';
