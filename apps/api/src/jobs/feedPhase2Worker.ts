import { Worker } from 'bullmq';
import OpenAI from 'openai';
import { YoutubeTranscript } from 'youtube-transcript';
import { createAdminClient } from '../db/supabaseAdmin';
import { feedPhase2Queue, type FeedPhase2JobData } from './queue';
import { generateRecipeEmbedding } from '../services/feed/embedRecipe';

const MAX_CONCURRENCY = 3;

const SYSTEM_PROMPT = `あなたはレシピ動画の内容を構造化するアシスタントです。
以下のJSONを返してください（他のテキストは不要）：
{
  "materials": [{ "name": "食材名", "amount": "分量" }],
  "steps": [{ "stepNumber": 1, "description": "手順テキスト" }],
  "cookTimeMinutes": 20,
  "tags": []
}

tagsは以下から当てはまるもののみ選択（複数可、なければ空配列）:
["毎日食べたい", "ちょっと特別に", "未知の国の料理", "さっぱりと", "今が旬"]

判断基準:
  毎日食べたい    → 平日の夕食に出せる、家庭料理、手軽、シンプルな食材
  ちょっと特別に  → 手間がかかる、来客・記念日向け、盛り付けが映える
  未知の国の料理  → 日本・韓国・中国以外の料理、珍しい食材・スパイス
  さっぱりと      → あっさり、野菜多め、胃に軽い
  今が旬          → タイトル・材料に季節の食材が含まれる`;

export async function runFeedPhase2Directly(data: FeedPhase2JobData): Promise<void> {
  const supabase = createAdminClient();
  const { feedContentId, sourceUrl, title } = data;

  // 1. 字幕取得
  let transcriptText = '';
  try {
    const url = new URL(sourceUrl);
    const videoId = url.searchParams.get('v') ?? '';
    if (videoId) {
      const transcript = await YoutubeTranscript.fetchTranscript(videoId);
      transcriptText = transcript
        .map((t: { text: string }) => t.text)
        .join(' ')
        .slice(0, 3000);
    }
  } catch {
    console.warn(`[FeedPhase2] transcript unavailable: ${feedContentId}`);
  }

  // 字幕なし → failed
  if (!transcriptText) {
    await supabase
      .from('feed_content')
      .update({ phase2_status: 'failed' })
      .eq('id', feedContentId);
    return;
  }

  // 2. LLM 抽出
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn('[FeedPhase2] OPENAI_API_KEY not set, skipping');
    return;
  }

  const client = new OpenAI({ apiKey });

  let structured: Record<string, unknown> = {};
  try {
    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      max_tokens: 2000,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `タイトル: ${title}\n\n字幕:\n${transcriptText}` },
      ],
    });

    const content = completion.choices[0]?.message?.content ?? '{}';
    structured = JSON.parse(content) as Record<string, unknown>;
  } catch (err) {
    console.error(`[FeedPhase2] LLM parsing failed: ${feedContentId}`, err);
    await supabase
      .from('feed_content')
      .update({ phase2_status: 'failed' })
      .eq('id', feedContentId);
    return;
  }

  const materials = Array.isArray(structured.materials) ? structured.materials : [];
  const steps = Array.isArray(structured.steps) ? structured.steps : [];
  const cookTimeMinutes =
    typeof structured.cookTimeMinutes === 'number' ? structured.cookTimeMinutes : null;
  const llmTags: string[] = Array.isArray(structured.tags)
    ? (structured.tags as string[])
    : [];

  // 3. embedding 生成
  let embedding: number[] = [];
  try {
    embedding = await generateRecipeEmbedding(title, llmTags);
  } catch (err) {
    console.error(`[FeedPhase2] embedding generation failed: ${feedContentId}`, err);
    await supabase
      .from('feed_content')
      .update({ phase2_status: 'failed' })
      .eq('id', feedContentId);
    return;
  }

  // 4. 既存タグと union
  const { data: existing } = await supabase
    .from('feed_content')
    .select('tags')
    .eq('id', feedContentId)
    .single();

  const existingTags: string[] = Array.isArray(existing?.tags)
    ? (existing.tags as string[])
    : [];
  const mergedTags = [...new Set([...existingTags, ...llmTags])];

  // 5. 更新
  const { error: updateError } = await supabase
    .from('feed_content')
    .update({
      materials,
      steps,
      cook_time_minutes: cookTimeMinutes,
      tags: mergedTags,
      embedding,
      phase2_status: 'done',
    })
    .eq('id', feedContentId);

  if (updateError) {
    console.error(`[FeedPhase2] DB update failed: ${feedContentId}`, updateError);
    await supabase
      .from('feed_content')
      .update({ phase2_status: 'failed' })
      .eq('id', feedContentId);
    return;
  }

  console.info(
    `[FeedPhase2] done: ${feedContentId} (${materials.length} materials, ${steps.length} steps)`
  );
}

export function startFeedPhase2Worker(): Worker<FeedPhase2JobData> | null {
  if (!feedPhase2Queue) {
    console.info('[FeedPhase2] queue not available, worker not started');
    return null;
  }

  const worker = new Worker<FeedPhase2JobData>(
    'feedPhase2',
    async (job) => {
      await runFeedPhase2Directly(job.data);
    },
    {
      connection: feedPhase2Queue.opts.connection as object,
      concurrency: MAX_CONCURRENCY,
    }
  );

  worker.on('failed', (job, err) => {
    console.error(`[FeedPhase2] job failed: ${job?.id}`, err);
    if (job && (job.attemptsMade ?? 0) >= ((job.opts.attempts as number | undefined) ?? 3)) {
      const supabase = createAdminClient();
      void supabase
        .from('feed_content')
        .update({ phase2_status: 'failed' })
        .eq('id', job.data.feedContentId);
    }
  });

  console.info('[FeedPhase2] worker started (concurrency: 3)');
  return worker;
}
