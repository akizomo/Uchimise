/**
 * 手動スクリプト: 週次ピックを生成
 * 使い方:
 *   pnpm pick:weekly
 *   pnpm pick:weekly --week 2026-W16
 */

import { triggerWeeklyPick } from '../jobs/weeklyPickJob';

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

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  let weekLabel: string | undefined;

  // --week オプションを解析
  const weekIndex = args.indexOf('--week');
  if (weekIndex !== -1 && weekIndex + 1 < args.length) {
    weekLabel = args[weekIndex + 1];
  }

  weekLabel = weekLabel || getWeekLabel();

  console.log(`[WeeklyPick] Triggering pick for week: ${weekLabel}`);

  try {
    await triggerWeeklyPick({
      triggeredBy: 'manual',
      weekLabel,
    });
    console.log('[WeeklyPick] Triggered successfully');
    process.exit(0);
  } catch (err) {
    console.error('[WeeklyPick] Error:', err);
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
