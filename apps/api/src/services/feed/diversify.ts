import type { FeedItem } from './vectorSearch';

// UI タグと 1:1 対応するパターンキー。
// タグ構成を変更する際はこのファイルと以下を合わせて更新する:
//   - apps/api/src/routes/feed.ts (mix 比率)
//   - apps/api/src/services/discovery/config/patternTags.ts
//   - apps/api/src/data/discover_tags.json
//   - apps/mobile/app/(tabs)/discover.tsx (DISCOVER_TAGS)
export type PatternKey = 'everyday' | 'special' | 'discovery' | 'seasonal';

const PRIMARY_PATTERN_TAGS: Record<PatternKey, string> = {
  everyday:  '毎日食べたい',
  special:   'ちょっと特別に',
  discovery: '未知の国の料理',
  seasonal:  '今が旬',
};

function detectPattern(tags: string[]): PatternKey | null {
  for (const [pattern, tag] of Object.entries(PRIMARY_PATTERN_TAGS) as Array<[PatternKey, string]>) {
    if (tags.includes(tag)) return pattern;
  }
  return null;
}

function detectCuisine(tags: string[]): string {
  const cuisine = tags.find((t) => t.endsWith('料理'));
  return cuisine ?? 'other';
}

export interface DiversifyOptions {
  limit: number;
  /** フィード 1 ページに必ず「未知の国の料理」を 1 件含める */
  requireDiscovery: boolean;
  mix?: Record<PatternKey, number>;
}

const DEFAULT_MIX: Record<PatternKey, number> = {
  everyday:  0.40,
  discovery: 0.25,
  special:   0.20,
  seasonal:  0.15,
};

function normalizeMix(mix: Record<PatternKey, number>): Record<PatternKey, number> {
  const sum = Object.values(mix).reduce((a, b) => a + b, 0);
  if (sum <= 0) return DEFAULT_MIX;
  return {
    everyday:  mix.everyday  / sum,
    special:   mix.special   / sum,
    discovery: mix.discovery / sum,
    seasonal:  mix.seasonal  / sum,
  };
}

function computeTargets(limit: number, mix: Record<PatternKey, number>): Record<PatternKey, number> {
  const normalized = normalizeMix(mix);
  const floors: Record<PatternKey, number> = {
    everyday:  Math.floor(limit * normalized.everyday),
    special:   Math.floor(limit * normalized.special),
    discovery: Math.floor(limit * normalized.discovery),
    seasonal:  Math.floor(limit * normalized.seasonal),
  };

  let remaining = limit - Object.values(floors).reduce((a, b) => a + b, 0);

  const remainders = (Object.keys(floors) as PatternKey[])
    .map((k) => ({
      k,
      r: limit * normalized[k] - floors[k],
    }))
    .sort((a, b) => b.r - a.r);

  for (let i = 0; i < remainders.length && remaining > 0; i += 1) {
    floors[remainders[i]!.k] += 1;
    remaining -= 1;
  }

  return floors;
}

/**
 * Re-rank candidate items with diversity constraints.
 *
 * Rules:
 * - 同じクリエイターを連続させない
 * - 同じ料理ジャンルを 3 連続させない
 * - requireDiscovery=true のとき、ページ内に「未知の国の料理」を 1 件以上保証
 * - mix 比率に基づきパターンをバランスよく配置
 */
export function diversifyFeed(items: FeedItem[], options: DiversifyOptions): FeedItem[] {
  if (items.length <= 1) return items.slice(0, options.limit);

  const buckets: Record<PatternKey | 'unknown', FeedItem[]> = {
    everyday:  [],
    special:   [],
    discovery: [],
    seasonal:  [],
    unknown:   [],
  };

  for (const item of items) {
    const pattern = detectPattern(item.tags) ?? 'unknown';
    buckets[pattern].push(item);
  }

  const target = computeTargets(options.limit, options.mix ?? DEFAULT_MIX);
  const placedCount: Record<PatternKey, number> = {
    everyday: 0, special: 0, discovery: 0, seasonal: 0,
  };

  const out: FeedItem[] = [];
  let lastCreator = '';
  let lastCuisine = '';
  let cuisineStreak = 0;

  function canPlace(candidate: FeedItem): boolean {
    const creator = candidate.creatorName ?? '';
    if (creator && creator === lastCreator) return false;

    // 料理ジャンルタグがある場合のみストリーク制約を適用
    const cuisine = detectCuisine(candidate.tags);
    if (cuisine !== 'other') {
      const nextStreak = cuisine === lastCuisine ? cuisineStreak + 1 : 1;
      if (nextStreak >= 3) return false;
    }

    return true;
  }

  function place(candidate: FeedItem) {
    out.push(candidate);
    const creator = candidate.creatorName ?? '';
    const cuisine = detectCuisine(candidate.tags);
    const pattern = detectPattern(candidate.tags);
    if (pattern) placedCount[pattern] += 1;

    lastCreator = creator || lastCreator;
    if (cuisine === lastCuisine) {
      cuisineStreak += 1;
    } else {
      lastCuisine = cuisine;
      cuisineStreak = 1;
    }
  }

  function nextPatternOrder(): PatternKey[] {
    // 目標に対して最も不足しているパターンを優先
    const gaps = (Object.keys(target) as PatternKey[])
      .map((k) => ({ k, gap: target[k] - placedCount[k] }))
      .filter((x) => x.gap > 0)
      .sort((a, b) => b.gap - a.gap);
    return gaps.map((g) => g.k);
  }

  // グリーディー: 最も不足しているパターンから順に配置
  while (out.length < options.limit) {
    let placed = false;

    const order = nextPatternOrder();
    for (const key of order) {
      const bucket = buckets[key];
      const idx = bucket.findIndex(canPlace);
      if (idx >= 0) {
        const [candidate] = bucket.splice(idx, 1);
        place(candidate);
        placed = true;
        break;
      }
    }

    if (placed) continue;

    // フォールバック: 制約を満たす任意のアイテム
    const allBuckets = Object.values(buckets).flat();
    const idx = allBuckets.findIndex(canPlace);
    if (idx >= 0) {
      const candidate = allBuckets[idx]!;
      const pattern = detectPattern(candidate.tags) ?? 'unknown';
      const srcBucket = buckets[pattern];
      const srcIdx = srcBucket.findIndex((x) => x.id === candidate.id);
      if (srcIdx >= 0) srcBucket.splice(srcIdx, 1);
      place(candidate);
      continue;
    }

    // 最終フォールバック: 残りをそのまま追加
    const remaining = items.filter((i) => !out.some((o) => o.id === i.id));
    out.push(...remaining);
    break;
  }

  const trimmed = out.slice(0, options.limit);

  // 「未知の国の料理」がページ内に 1 件もない場合は末尾に差し込む
  if (options.requireDiscovery) {
    const hasDiscovery = trimmed.some((i) => detectPattern(i.tags) === 'discovery');
    if (!hasDiscovery) {
      const candidate = items.find((i) => detectPattern(i.tags) === 'discovery');
      if (candidate) {
        trimmed[trimmed.length - 1] = candidate;
      }
    }
  }

  return trimmed;
}
