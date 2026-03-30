// タグ構成を変更する際はこのファイルと以下を合わせて更新する:
//   - apps/api/src/services/feed/diversify.ts (PatternKey 定義・mix 比率)
//   - apps/api/src/services/discovery/config/whitelistSources.ts (fixedTags)
//   - apps/api/src/data/discover_tags.json
//   - apps/mobile/app/(tabs)/discover.tsx (DISCOVER_TAGS)
export type PatternKey = 'A' | 'B' | 'C' | 'D' | 'E';

// Primary pattern tags — feed/diversify.ts の PatternKey との対応:
//   A (seasonal)   → 今が旬
//   B (discovery)  → 未知の国の料理
//   C (special)    → ちょっと特別に (技術・本格系)
//   D (everyday)   → 毎日食べたい
//   E (special)    → ちょっと特別に (誰かに作る系)
export const PRIMARY_PATTERN_TAGS: Record<PatternKey, string> = {
  A: '今が旬',
  B: '未知の国の料理',
  C: 'ちょっと特別に',
  D: '毎日食べたい',
  E: 'ちょっと特別に',
};

export interface FixedTagRule {
  tag: string;
  patterns: PatternKey[];
}

export const FIXED_TAG_RULES: FixedTagRule[] = [
  { tag: '誰かに作りたい',         patterns: ['E'] },
  { tag: '作ったことのない調理法', patterns: ['B', 'C'] },
];

export function getFixedTagsForPattern(pattern: PatternKey): string[] {
  const tags = [PRIMARY_PATTERN_TAGS[pattern]];
  for (const rule of FIXED_TAG_RULES) {
    if (rule.patterns.includes(pattern)) tags.push(rule.tag);
  }
  return Array.from(new Set(tags));
}
