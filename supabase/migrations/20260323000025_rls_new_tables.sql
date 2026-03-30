-- ============================================================
-- Migration 25: RLS policies — 新規テーブル全社
-- IA整備 Step 3
-- ============================================================

-- ----------------------------------------------------------
-- creators（全ユーザーが読み取り可能 / 書き込みはサービスロールのみ）
-- ----------------------------------------------------------
ALTER TABLE creators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read creators"
  ON creators FOR SELECT
  USING (true);

-- INSERT/UPDATE/DELETE は service_role のみ（RLS で制限）

-- ----------------------------------------------------------
-- user_preferences（自分のレコードのみ）
-- ----------------------------------------------------------
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own preferences"
  ON user_preferences FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own preferences"
  ON user_preferences FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own preferences"
  ON user_preferences FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own preferences"
  ON user_preferences FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------
-- user_follows_creator（自分のフォロー行のみ）
-- ----------------------------------------------------------
ALTER TABLE user_follows_creator ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own follows"
  ON user_follows_creator FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own follows"
  ON user_follows_creator FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own follows"
  ON user_follows_creator FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own follows"
  ON user_follows_creator FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------
-- recipe_ingredients（親 recipe の所有者のみ）
-- ----------------------------------------------------------
ALTER TABLE recipe_ingredients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own recipe_ingredients"
  ON recipe_ingredients FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own recipe_ingredients"
  ON recipe_ingredients FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own recipe_ingredients"
  ON recipe_ingredients FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own recipe_ingredients"
  ON recipe_ingredients FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------
-- substitutions（親 recipe_ingredient の所有者のみ）
-- ----------------------------------------------------------
ALTER TABLE substitutions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own substitutions"
  ON substitutions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM recipe_ingredients ri
      JOIN recipes r ON r.id = ri.recipe_id
      WHERE ri.id = ingredient_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own substitutions"
  ON substitutions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM recipe_ingredients ri
      JOIN recipes r ON r.id = ri.recipe_id
      WHERE ri.id = ingredient_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own substitutions"
  ON substitutions FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM recipe_ingredients ri
      JOIN recipes r ON r.id = ri.recipe_id
      WHERE ri.id = ingredient_id AND r.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------
-- recipe_steps（親 recipe の所有者のみ）
-- ----------------------------------------------------------
ALTER TABLE recipe_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own recipe_steps"
  ON recipe_steps FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own recipe_steps"
  ON recipe_steps FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own recipe_steps"
  ON recipe_steps FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own recipe_steps"
  ON recipe_steps FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------
-- extraction_jobs（親 recipe の所有者のみ）
-- ----------------------------------------------------------
ALTER TABLE extraction_jobs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own extraction_jobs"
  ON extraction_jobs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM recipes r
      WHERE r.id = recipe_id AND r.user_id = auth.uid()
    )
  );

-- INSERT/UPDATE は service_role のみ（BullMQ ワーカー）

-- ----------------------------------------------------------
-- meal_plans（自分の週コンテナのみ）
-- ----------------------------------------------------------
ALTER TABLE meal_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own meal_plans"
  ON meal_plans FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own meal_plans"
  ON meal_plans FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own meal_plans"
  ON meal_plans FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own meal_plans"
  ON meal_plans FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------
-- meal_plan_entries（親 meal_plan の所有者のみ）
-- ----------------------------------------------------------
ALTER TABLE meal_plan_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own meal_plan_entries"
  ON meal_plan_entries FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM meal_plans mp
      WHERE mp.id = meal_plan_id AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own meal_plan_entries"
  ON meal_plan_entries FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM meal_plans mp
      WHERE mp.id = meal_plan_id AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own meal_plan_entries"
  ON meal_plan_entries FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM meal_plans mp
      WHERE mp.id = meal_plan_id AND mp.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------
-- shopping_lists（自分のリストのみ）
-- ----------------------------------------------------------
ALTER TABLE shopping_lists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own shopping_lists"
  ON shopping_lists FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own shopping_lists"
  ON shopping_lists FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own shopping_lists"
  ON shopping_lists FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own shopping_lists"
  ON shopping_lists FOR DELETE
  USING (auth.uid() = user_id);

-- ----------------------------------------------------------
-- shopping_items（親 shopping_list の所有者のみ）
-- ----------------------------------------------------------
ALTER TABLE shopping_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own shopping_items"
  ON shopping_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM shopping_lists sl
      WHERE sl.id = list_id AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own shopping_items"
  ON shopping_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM shopping_lists sl
      WHERE sl.id = list_id AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own shopping_items"
  ON shopping_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM shopping_lists sl
      WHERE sl.id = list_id AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own shopping_items"
  ON shopping_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM shopping_lists sl
      WHERE sl.id = list_id AND sl.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------
-- cooking_sessions（親 cooking_record の所有者のみ）
-- ----------------------------------------------------------
ALTER TABLE cooking_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own cooking_sessions"
  ON cooking_sessions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM cooking_records cr
      WHERE cr.id = cooking_record_id AND cr.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own cooking_sessions"
  ON cooking_sessions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM cooking_records cr
      WHERE cr.id = cooking_record_id AND cr.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own cooking_sessions"
  ON cooking_sessions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM cooking_records cr
      WHERE cr.id = cooking_record_id AND cr.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own cooking_sessions"
  ON cooking_sessions FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM cooking_records cr
      WHERE cr.id = cooking_record_id AND cr.user_id = auth.uid()
    )
  );
