import { Queue, Worker } from 'bullmq';
import { createAdminClient } from '../db/supabaseAdmin';
import type { WeeklyPickJobData } from '../types/discovery';
import type { ThemeKey } from '../types/discovery';

const redisUrl = process.env.UPSTASH_REDIS_REST_URL ?? '';

function isQueueEnabled(): boolean {
  return Boolean(redisUrl);
}

/**
 * ISO週番号（YYYY-WNN形式）を計算
 */
function getWeekLabel(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export const weeklyPickQueue: Queue<WeeklyPickJobData> | null = isQueueEnabled()
  ? new Queue<WeeklyPickJobData>('weeklyPick', {
      connection: { host: redisUrl },
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 20,
        removeOnFail: 10,
      },
    })
  : null;

/**
 * 週次ピック処理の本体
 */
async function executeWeeklyPick(weekLabel: string): Promise<void> {
  const supabase = createAdminClient();
  const THEMES: ThemeKey[] = ['seasonal', 'international', 'technique', 'special'];
  const PICK_COUNT = 5;

  // 既に今週分が存在するか確認
  const { data: existingPicks, error: checkError } = await supabase
    .from('curated_weekly_picks')
    .select('id')
    .eq('week_label', weekLabel)
    .limit(1);

  if (checkError) {
    console.error(`[WeeklyPick] Check error: ${checkError.message}`);
    return;
  }

  if (existingPicks && existingPicks.length > 0) {
    console.log(`[WeeklyPick] Week ${weekLabel} already has picks, skipping`);
    return;
  }

  // テーマごとに処理
  for (const theme of THEMES) {
    try {
      // 承認プールから未使用のコンテンツを取得
      const { data: candidates, error: poolError } = await supabase
        .from('curated_content')
        .select('id, approved_at, used_weeks')
        .eq('theme', theme)
        .order('approved_at', { ascending: false })
        .limit(100);

      if (poolError) {
        console.error(`[WeeklyPick] Pool fetch error (${theme}):`, poolError);
        continue;
      }

      // used_weeks に weekLabel が含まれていないものをフィルタ
      const availableCandidates = (candidates || []).filter(
        (c: { used_weeks: string[] }) => !(c.used_weeks || []).includes(weekLabel)
      );

      if (availableCandidates.length === 0) {
        console.warn(`[WeeklyPick] No candidates for theme: ${theme}`);
        continue;
      }

      // 上位5件（またはそれ以下）を選出
      const selectedIds = availableCandidates
        .slice(0, PICK_COUNT)
        .map((c: { id: string }) => c.id);

      // curated_weekly_picks に挿入
      const insertData = selectedIds.map((curatedContentId: string, idx: number) => ({
        week_label: weekLabel,
        theme,
        curated_content_id: curatedContentId,
        display_order: idx,
      }));

      const { error: insertError } = await supabase
        .from('curated_weekly_picks')
        .insert(insertData);

      if (insertError) {
        console.error(`[WeeklyPick] Insert error (${theme}):`, insertError);
        continue;
      }

      // used_weeks を更新
      for (const curatedContentId of selectedIds) {
        const { data: current, error: fetchErr } = await supabase
          .from('curated_content')
          .select('used_weeks')
          .eq('id', curatedContentId)
          .single();

        if (!fetchErr && current) {
          const updatedWeeks = [...(current.used_weeks || []), weekLabel];
          await supabase
            .from('curated_content')
            .update({ used_weeks: updatedWeeks })
            .eq('id', curatedContentId);
        }
      }

      console.log(`[WeeklyPick] Picked ${selectedIds.length} items for theme: ${theme}`);
    } catch (err) {
      console.error(`[WeeklyPick] Error processing theme ${theme}:`, err);
    }
  }

  console.log(`[WeeklyPick] Completed for week: ${weekLabel}`);
}

/**
 * 週次ピックをトリガー
 */
export async function triggerWeeklyPick(data: WeeklyPickJobData): Promise<void> {
  const weekLabel = data.weekLabel || getWeekLabel();

  if (weeklyPickQueue) {
    await weeklyPickQueue.add('process', { ...data, weekLabel });
  } else {
    // Redis未設定時はインプロセス実行
    executeWeeklyPick(weekLabel).catch(err => {
      console.error('[WeeklyPick] Direct execution failed:', err);
    });
  }
}

/**
 * ワーカーの初期化（Queue使用時）
 */
export function initWeeklyPickWorker(): Worker<WeeklyPickJobData> | null {
  if (!weeklyPickQueue) return null;

  const worker = new Worker<WeeklyPickJobData>(
    'weeklyPick',
    async job => {
      const { weekLabel } = job.data;
      await executeWeeklyPick(weekLabel || getWeekLabel());
    },
    {
      connection: { host: redisUrl },
      concurrency: 1,
    }
  );

  worker.on('completed', job => {
    console.log(`[WeeklyPickWorker] Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[WeeklyPickWorker] Job ${job?.id} failed:`, err);
  });

  return worker;
}
