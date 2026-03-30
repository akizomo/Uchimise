import { Hono } from 'hono';
import type { AppEnv } from '../types/hono';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';

import { createAdminClient } from '../db/supabaseAdmin';

const collectionsRoute = new Hono<AppEnv>();

const createCollectionSchema = z.object({
  name: z.string().min(1).max(100),
});

const addRecipeSchema = z.object({
  recipeId: z.string().uuid(),
  position: z.number().int().min(0).optional(),
});

const reorderSchema = z.object({
  recipeIds: z.array(z.string().uuid()),
});

// ── Helpers ──────────────────────────────────────────────────────────────────

type SupabaseClient = ReturnType<typeof createAdminClient>;

/** どのコレクションにも属していないレシピを返す */
async function getUncategorizedRecipes(supabase: SupabaseClient, userId: string) {
  const { data: colRows } = await supabase
    .from('collections')
    .select('id')
    .eq('user_id', userId);

  const colIds = (colRows ?? []).map((c) => c.id);

  const { data: allRecipes } = await supabase
    .from('recipes')
    .select('id, thumbnail_url')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (!allRecipes?.length) return [];

  let categorizedIds = new Set<string>();
  if (colIds.length > 0) {
    const { data: crRows } = await supabase
      .from('collection_recipes')
      .select('recipe_id')
      .in('collection_id', colIds);
    categorizedIds = new Set((crRows ?? []).map((r) => r.recipe_id));
  }

  return allRecipes.filter((r) => !categorizedIds.has(r.id));
}

// GET /api/collections
collectionsRoute.get('/', async (c) => {
  const userId = c.get('userId') as string;
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('collections')
    .select(`
      id, name, is_auto, created_at, user_id,
      collection_recipes(
        position,
        recipes(thumbnail_url)
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) return c.json({ success: false, error: 'Failed to fetch collections' }, 500);

  const enriched = (data ?? []).map((item) => {
    const collectionRecipes = (item.collection_recipes ?? []) as Array<{
      position: number;
      recipes: { thumbnail_url: string | null } | { thumbnail_url: string | null }[] | null;
    }>;
    const preview_thumbnails = collectionRecipes
      .sort((a, b) => a.position - b.position)
      .slice(0, 4)
      .map((cr) => {
        const r = cr.recipes;
        if (!r) return null;
        if (Array.isArray(r)) return r[0]?.thumbnail_url ?? null;
        return r.thumbnail_url;
      })
      .filter((url): url is string => Boolean(url));
    return {
      id: item.id,
      name: item.name,
      is_auto: item.is_auto,
      created_at: item.created_at,
      user_id: item.user_id,
      recipe_count: collectionRecipes.length,
      preview_thumbnails,
    };
  });

  // 未分類レシピがあれば末尾に仮想コレクションとして追加
  const uncategorized = await getUncategorizedRecipes(supabase, userId);
  if (uncategorized.length > 0) {
    enriched.push({
      id: 'uncategorized',
      name: '未分類',
      is_auto: true,
      created_at: '',
      user_id: userId,
      recipe_count: uncategorized.length,
      preview_thumbnails: uncategorized
        .slice(0, 4)
        .map((r) => r.thumbnail_url)
        .filter((u): u is string => Boolean(u)),
    });
  }

  return c.json({ success: true, data: enriched });
});

// GET /api/collections/uncategorized — 仮想コレクション（どこにも属さないレシピ）
// NOTE: /:id より前に定義しないと 'uncategorized' がパラメータとして扱われる
collectionsRoute.get('/uncategorized', async (c) => {
  const userId = c.get('userId') as string;
  const supabase = createAdminClient();

  const uncategorized = await getUncategorizedRecipes(supabase, userId);

  const { data: recipeDetails } = uncategorized.length > 0
    ? await supabase
        .from('recipes')
        .select('id, title, thumbnail_url, source_type, cook_time_minutes, creator_name')
        .in('id', uncategorized.map((r) => r.id))
        .order('created_at', { ascending: false })
    : { data: [] };

  return c.json({
    success: true,
    data: {
      id: 'uncategorized',
      name: '未分類',
      is_auto: true,
      recipe_count: uncategorized.length,
      preview_thumbnails: uncategorized
        .slice(0, 4)
        .map((r) => r.thumbnail_url)
        .filter((u): u is string => Boolean(u)),
      recipes: recipeDetails ?? [],
    },
  });
});

// GET /api/collections/:id — コレクション詳細（レシピ一覧付き）
collectionsRoute.get('/:id', async (c) => {
  const userId = c.get('userId') as string;
  const { id } = c.req.param();
  const supabase = createAdminClient();

  const { data: collection, error } = await supabase
    .from('collections')
    .select(`
      id, name, is_auto, created_at,
      collection_recipes(
        position,
        recipes(id, title, thumbnail_url, source_type, cook_time_minutes, creator_name)
      )
    `)
    .eq('id', id)
    .eq('user_id', userId)
    .single();

  if (error || !collection) return c.json({ success: false, error: 'Collection not found' }, 404);

  const collectionRecipes = (collection.collection_recipes ?? []) as Array<{
    position: number;
    recipes: {
      id: string;
      title: string;
      thumbnail_url: string | null;
      source_type: string;
      cook_time_minutes: number | null;
      creator_name: string | null;
    } | null;
  }>;

  const recipes = collectionRecipes
    .sort((a, b) => a.position - b.position)
    .map((cr) => cr.recipes)
    .filter((r): r is NonNullable<typeof r> => r !== null);

  return c.json({
    success: true,
    data: {
      id: collection.id,
      name: collection.name,
      is_auto: collection.is_auto,
      recipe_count: recipes.length,
      preview_thumbnails: [],
      recipes,
    },
  });
});

// POST /api/collections
collectionsRoute.post('/', zValidator('json', createCollectionSchema), async (c) => {
  const userId = c.get('userId') as string;
  const { name } = c.req.valid('json');
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('collections')
    .insert({ user_id: userId, name, is_auto: false })
    .select()
    .single();

  if (error || !data) return c.json({ success: false, error: 'Failed to create collection' }, 500);
  return c.json({ success: true, data }, 201);
});

// DELETE /api/collections/:id
collectionsRoute.delete('/:id', async (c) => {
  const userId = c.get('userId') as string;
  const { id } = c.req.param();
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('collections')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) return c.json({ success: false, error: 'Failed to delete collection' }, 500);
  return c.json({ success: true });
});

// POST /api/collections/:id/recipes — add recipe to collection
collectionsRoute.post('/:id/recipes', zValidator('json', addRecipeSchema), async (c) => {
  const userId = c.get('userId') as string;
  const { id: collectionId } = c.req.param();
  const { recipeId, position = 0 } = c.req.valid('json');
  const supabase = createAdminClient();

  // Verify collection belongs to user
  const { data: collection } = await supabase
    .from('collections')
    .select('id')
    .eq('id', collectionId)
    .eq('user_id', userId)
    .single();

  if (!collection) return c.json({ success: false, error: 'Collection not found' }, 404);

  const { error } = await supabase
    .from('collection_recipes')
    .insert({ collection_id: collectionId, recipe_id: recipeId, position });

  if (error) return c.json({ success: false, error: 'Failed to add recipe' }, 500);
  return c.json({ success: true }, 201);
});

// DELETE /api/collections/:id/recipes/:recipeId
collectionsRoute.delete('/:id/recipes/:recipeId', async (c) => {
  const userId = c.get('userId') as string;
  const { id: collectionId, recipeId } = c.req.param();
  const supabase = createAdminClient();

  const { data: collection } = await supabase
    .from('collections')
    .select('id')
    .eq('id', collectionId)
    .eq('user_id', userId)
    .single();

  if (!collection) return c.json({ success: false, error: 'Collection not found' }, 404);

  const { error } = await supabase
    .from('collection_recipes')
    .delete()
    .eq('collection_id', collectionId)
    .eq('recipe_id', recipeId);

  if (error) return c.json({ success: false, error: 'Failed to remove recipe' }, 500);
  return c.json({ success: true });
});

// PATCH /api/collections/:id/recipes/reorder
collectionsRoute.patch('/:id/recipes/reorder', zValidator('json', reorderSchema), async (c) => {
  const userId = c.get('userId') as string;
  const { id: collectionId } = c.req.param();
  const { recipeIds } = c.req.valid('json');
  const supabase = createAdminClient();

  const { data: collection } = await supabase
    .from('collections')
    .select('id')
    .eq('id', collectionId)
    .eq('user_id', userId)
    .single();

  if (!collection) return c.json({ success: false, error: 'Collection not found' }, 404);

  // Update positions for each recipe
  const updates = recipeIds.map((recipeId, idx) =>
    supabase
      .from('collection_recipes')
      .update({ position: idx })
      .eq('collection_id', collectionId)
      .eq('recipe_id', recipeId)
  );

  await Promise.all(updates);
  return c.json({ success: true });
});

export { collectionsRoute };
