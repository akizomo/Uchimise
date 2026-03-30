import { Hono } from 'hono';
import type { AppEnv } from '../types/hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';

import { createAdminClient } from '../db/supabaseAdmin';

const mealPlansRoute = new Hono<AppEnv>();

const createMealPlanSchema = z.object({
  recipeId: z.string().uuid(),
  plannedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealSlot: z.enum(['breakfast', 'lunch', 'dinner']),
});

const weekQuerySchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

// GET /api/meal-plans?weekStart=YYYY-MM-DD
mealPlansRoute.get('/', zValidator('query', weekQuerySchema), async (c) => {
  const userId = c.get('userId') as string;
  const { weekStart } = c.req.valid('query');
  const supabase = createAdminClient();

  // Calculate week end (7 days)
  const start = new Date(weekStart);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const weekEnd = end.toISOString().split('T')[0];

  const { data, error } = await supabase
    .from('meal_plans')
    .select('*, recipes(*)')
    .eq('user_id', userId)
    .gte('planned_date', weekStart)
    .lte('planned_date', weekEnd)
    .order('planned_date', { ascending: true });

  if (error) return c.json({ success: false, error: 'Failed to fetch meal plans' }, 500);
  return c.json({ success: true, data });
});

// POST /api/meal-plans
mealPlansRoute.post('/', zValidator('json', createMealPlanSchema), async (c) => {
  const userId = c.get('userId') as string;
  const { recipeId, plannedDate, mealSlot } = c.req.valid('json');
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('meal_plans')
    .insert({ user_id: userId, recipe_id: recipeId, planned_date: plannedDate, meal_slot: mealSlot })
    .select()
    .single();

  if (error || !data) {
    if (error?.code === '23505') {
      return c.json({ success: false, error: 'Meal slot already occupied' }, 409);
    }
    return c.json({ success: false, error: 'Failed to create meal plan' }, 500);
  }

  return c.json({ success: true, data }, 201);
});

// GET /api/meal-plans/suggestion — 今日のおすすめレシピを1件返す
mealPlansRoute.get('/suggestion', async (c) => {
  const userId = c.get('userId') as string;
  const supabase = createAdminClient();

  // ユーザーの全レシピを取得
  const { data: recipes } = await supabase
    .from('recipes')
    .select('id, title, thumbnail_url, cook_time_minutes')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (!recipes?.length) {
    return c.json({ success: true, data: null });
  }

  // レシピごとの最終調理日を取得
  const { data: records } = await supabase
    .from('cooking_records')
    .select('recipe_id, cooked_at')
    .eq('user_id', userId)
    .order('cooked_at', { ascending: false });

  const lastCookedMap = new Map<string, string>();
  for (const rec of records ?? []) {
    if (!lastCookedMap.has(rec.recipe_id)) {
      lastCookedMap.set(rec.recipe_id, rec.cooked_at);
    }
  }

  // 未調理 → 最終調理日が古い順にソート
  const sorted = [...recipes].sort((a, b) => {
    const aDate = lastCookedMap.get(a.id);
    const bDate = lastCookedMap.get(b.id);
    if (!aDate && !bDate) return 0;
    if (!aDate) return -1;
    if (!bDate) return 1;
    return aDate < bDate ? -1 : 1;
  });

  const pick = sorted[0];
  const lastCookedAt = lastCookedMap.get(pick.id) ?? null;

  // コピータイプを決定
  const now = new Date();
  const hour = now.getHours();
  const dayOfWeek = now.getDay(); // 0=日, 6=土
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  let copyType: 'interval' | 'uncooked' | 'weekend' | 'time_of_day';
  if (!lastCookedAt) {
    copyType = 'uncooked';
  } else {
    const daysSince = (Date.now() - new Date(lastCookedAt).getTime()) / (1000 * 60 * 60 * 24);
    if (isWeekend && hour >= 17) {
      copyType = 'weekend';
    } else if (daysSince >= 14) {
      copyType = 'interval';
    } else {
      copyType = 'time_of_day';
    }
  }

  return c.json({ success: true, data: { recipe: pick, copyType, lastCookedAt } });
});

// DELETE /api/meal-plans/:id
mealPlansRoute.delete('/:id', async (c) => {
  const userId = c.get('userId') as string;
  const { id } = c.req.param();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('meal_plans')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) return c.json({ success: false, error: 'Failed to delete meal plan' }, 500);
  return c.json({ success: true });
});

export { mealPlansRoute };
