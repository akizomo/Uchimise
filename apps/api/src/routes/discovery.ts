import { Hono } from 'hono';
import { createAdminClient } from '../db/supabaseAdmin';
import type { AppEnv } from '../types/hono';
import type { CuratedItem, ThemeContent, DiscoveryThemesResponse, ThemeKey } from '../types/discovery';

const discoveryRoute = new Hono<AppEnv>();

const THEME_LABELS: Record<ThemeKey, string> = {
  seasonal: '旬の一皿',
  international: '異国の食卓',
  technique: '今月の一手',
  special: '誰かのための一品',
};

const THEME_ORDER: ThemeKey[] = ['seasonal', 'international', 'technique', 'special'];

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

/**
 * 週次ピックが未生成の場合、オンデマンドで実行
 */
async function ensureWeeklyPickExists(weekLabel: string): Promise<void> {
  const supabase = createAdminClient();

  // 既に今週分が存在するか確認
  const { data: existingPicks } = await supabase
    .from('curated_weekly_picks')
    .select('id')
    .eq('week_label', weekLabel)
    .limit(1);

  if (existingPicks && existingPicks.length > 0) {
    return;
  }

  // オンデマンドで週次ピックを生成
  const { triggerWeeklyPick } = await import('../jobs/weeklyPickJob');
  await triggerWeeklyPick({ triggeredBy: 'on_demand', weekLabel });
}

/**
 * GET /api/discovery/themes
 * 今週の4テーマコンテンツを一括取得
 */
discoveryRoute.get('/themes', async (c) => {
  const supabase = createAdminClient();
  const weekLabel = getWeekLabel();

  try {
    // ピックが未生成なら生成
    await ensureWeeklyPickExists(weekLabel);

    // 週次ピックをテーマごとに取得
    const { data: picks, error: picksError } = await supabase
      .from('curated_weekly_picks')
      .select(`
        theme,
        display_order,
        curated_content_id,
        curated_content(
          id,
          feed_content_id,
          note,
          feed_content(
            id,
            title,
            source_url,
            source_type,
            thumbnail_url,
            tags
          )
        )
      `)
      .eq('week_label', weekLabel)
      .order('theme')
      .order('display_order');

    if (picksError) {
      console.error('Failed to fetch picks:', picksError);
      return c.json({ success: false, error: 'fetch_picks_failed' }, 500);
    }

    // データを再構築（型安全性のため）
    const itemsByTheme = new Map<ThemeKey, CuratedItem[]>();
    THEME_ORDER.forEach(theme => itemsByTheme.set(theme, []));

    (picks || []).forEach((pick: any) => {
      const theme = pick.theme as ThemeKey;
      const curatedContent = pick.curated_content;
      const feedContent = curatedContent?.feed_content;

      if (!feedContent) {
        console.warn(`[Discovery] Missing feed_content for pick ${pick.curated_content_id}`);
        return;
      }

      const items = itemsByTheme.get(theme) || [];
      if (items.length < 5) {
        const item: CuratedItem = {
          id: curatedContent.id,
          feedContentId: curatedContent.feed_content_id,
          title: feedContent.title || 'Untitled',
          thumbnailUrl: feedContent.thumbnail_url || '',
          cookTimeMinutes: null,
          sourceUrl: feedContent.source_url,
          sourceType: feedContent.source_type,
          note: curatedContent.note,
          isFirstChallenge: false,
        };
        items.push(item);
        itemsByTheme.set(theme, items);
      }
    });

    // レスポンスを構築
    const themes: ThemeContent[] = THEME_ORDER.map(theme => ({
      theme,
      themeLabel: THEME_LABELS[theme],
      weekLabel,
      items: itemsByTheme.get(theme) || [],
    }));

    const response: DiscoveryThemesResponse = {
      themes,
      weekLabel,
    };

    return c.json({ success: true, data: response });
  } catch (error) {
    console.error('Discovery endpoint error:', error);
    return c.json({ success: false, error: 'internal_error' }, 500);
  }
});

export { discoveryRoute };
