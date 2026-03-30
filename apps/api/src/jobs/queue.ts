import { Queue } from 'bullmq';
import { createAdminClient } from '../db/supabaseAdmin';
import { buildPhase2Context, parseVideoChapters } from '../services/phase2/promptBuilder';
import { structureRecipeWithClaude } from '../services/phase2/claudeClient';
import { normalizeRecipe } from '../services/phase2/normalizer';

const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? '';

export interface Phase2JobData {
  recipeId: string;
  userId: string;
}

function isQueueEnabled(): boolean {
  return Boolean(redisUrl);
}

export const phase2Queue: Queue<Phase2JobData> | null = isQueueEnabled()
  ? new Queue<Phase2JobData>('phase2', {
      connection: { host: redisUrl },
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    })
  : null;

/** Phase 2 をインプロセスで直接実行（Redis なし・ローカル開発用） */
async function runPhase2Directly(data: Phase2JobData): Promise<void> {
  const { recipeId, userId } = data;
  const supabase = createAdminClient();

  console.log(`[Phase2] start: ${recipeId}`);

  const { data: recipe, error: fetchError } = await supabase
    .from('recipes')
    .select('*')
    .eq('id', recipeId)
    .eq('user_id', userId)
    .single();

  if (fetchError || !recipe) {
    console.error(`[Phase2] recipe fetch failed: ${recipeId}`, fetchError?.message);
    // フェッチ失敗時も failed に更新してポーリングを止める
    await supabase
      .from('recipes')
      .update({ extraction_status: 'failed' })
      .eq('id', recipeId);
    return;
  }

  const rawDescription = (recipe.raw_description as string | null) ?? '';
  console.log(`[Phase2] raw_description length: ${rawDescription.length} chars`);

  // raw_description は "description\n\n---\n\ntranscript" 形式。
  // チャプターは description 部分（--- の前）にあるため、そこだけ対象にする。
  const descriptionPart = rawDescription.split('\n\n---\n\n')[0] ?? rawDescription;
  const videoChapters = parseVideoChapters(descriptionPart);
  console.log(`[Phase2] video chapters: ${videoChapters.length} found`);

  const context = buildPhase2Context({
    title: recipe.title as string,
    rawDescription: rawDescription || (recipe.title as string),
    phase1Ingredients: (recipe.ingredients as Array<{ name: string }>) ?? [],
    videoChapters: videoChapters.length > 0 ? videoChapters : undefined,
  });

  try {
    const structured = await structureRecipeWithClaude(recipe.title as string, context);
    const normalized = normalizeRecipe(structured);

    console.log(`[Phase2] structured: ${normalized.ingredients.length} ingredients, ${normalized.steps.length} steps`);

    // Phase 2 が 0 件を返した場合は Phase 1 の食材を保持する（上書きしない）
    const finalIngredients =
      normalized.ingredients.length > 0
        ? normalized.ingredients
        : ((recipe.ingredients as Array<{ name: string }>) ?? []);

    console.log(`[Phase2] final ingredients: ${finalIngredients.length} (phase2: ${normalized.ingredients.length}, phase1 fallback: ${finalIngredients === normalized.ingredients ? 'no' : 'yes'})`);

    const { error: updateError } = await supabase
      .from('recipes')
      .update({
        phase: 'phase2',
        extraction_status: 'done',
        ingredients: finalIngredients,
        steps: normalized.steps,
        tags: normalized.tags,
        cook_time_minutes: normalized.cookTimeMinutes ?? recipe.cook_time_minutes,
      })
      .eq('id', recipeId);

    if (updateError) {
      throw new Error(`DB update failed: ${updateError.message}`);
    }

    console.log(`[Phase2] done: ${recipeId}`);
  } catch (err) {
    console.error(`[Phase2] failed: ${recipeId}`, err);
    await supabase
      .from('recipes')
      .update({ extraction_status: 'failed' })
      .eq('id', recipeId);
  }
}

export async function enqueuePhase2(data: Phase2JobData): Promise<void> {
  if (phase2Queue) {
    await phase2Queue.add('process', data, { jobId: `phase2:${data.recipeId}` });
    return;
  }

  // Redis 未設定時はインプロセスで非同期実行（fire-and-forget）
  runPhase2Directly(data).catch((err) => {
    console.error('[Phase2] direct run failed:', err);
  });
}

// --- Feed Phase 2 Queue ---
export interface FeedPhase2JobData {
  feedContentId: string;
  sourceUrl: string;
  title: string;
}

export const feedPhase2Queue: Queue<FeedPhase2JobData> | null = isQueueEnabled()
  ? new Queue<FeedPhase2JobData>('feedPhase2', {
      connection: { host: redisUrl },
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 3_600_000 }, // 1時間リトライ
        removeOnComplete: 200,
        removeOnFail: 100,
      },
    })
  : null;

export async function enqueueFeedPhase2(data: FeedPhase2JobData): Promise<void> {
  if (feedPhase2Queue) {
    await feedPhase2Queue.add('process', data, {
      jobId: `feedPhase2:${data.feedContentId}`,
    });
  } else {
    // Redis未設定時はインプロセス実行
    import('./feedPhase2Worker').then(({ runFeedPhase2Directly }) => {
      runFeedPhase2Directly(data).catch((err: unknown) => {
        console.error('[FeedPhase2] direct run failed:', err);
      });
    }).catch(() => {});
  }
}
