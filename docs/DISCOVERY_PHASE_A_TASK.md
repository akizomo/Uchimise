# 発見タブ Phase A 実装タスク

> Cursor向け実装指示書 — 2026年3月
> 設計詳細は `docs/PRD_discovery_redesign_v3.md` を参照

---

## Context

発見タブを「マソンリーフィード（無限スクロール）」から「有限グリッド（週次・4テーマ）」に再設計する。
Phase Aでは以下の2点に集中する。UIの変更とバックエンドの承認プール基盤。For You（AIパーソナライズ）はPhase B以降。

参照すべきファイル:
- `CLAUDE.md` → 発見タブの画面仕様（最新）
- `apps/mobile/src/screens/DiscoverScreen.tsx` → 現行の発見タブUI
- `apps/api/src/routes/feed.ts` → 現行のフィード取得エンドポイント
- `supabase/migrations/20260316000006_create_feed_content.sql` → feed_content テーブル定義（参考）
- `apps/api/src/jobs/queue.ts` → BullMQ キュー設定（参考）

---

## Task

発見タブを有限グリッド型に変更し、編集キュレーションコンテンツ（`curated_content`）を週次で配信するバックエンドを実装する。

---

## 実装するファイル一覧

```
supabase/migrations/
└── 20260401000001_create_curated_content.sql   （新規作成）

apps/api/src/
├── routes/
│   └── discovery.ts                             （新規作成）
├── jobs/
│   ├── weeklyPickJob.ts                         （新規作成）
│   └── weeklyPickWorker.ts                      （新規作成）
└── types/
    └── discovery.ts                             （新規作成）

apps/mobile/src/
├── screens/
│   └── DiscoverScreen.tsx                       （既存ファイルを変更）
├── components/discovery/
│   ├── ThemeTabBar.tsx                          （新規作成）
│   ├── CuratedGrid.tsx                          （新規作成）
│   ├── CuratedCard.tsx                          （新規作成）
│   └── ForYouGate.tsx                           （新規作成）
└── hooks/
    └── useDiscovery.ts                          （新規作成）
```

---

## Constraints

- TypeScript strict 準拠。`any` 禁止
- `@uchimise/tokens` のカラー定数を必ず使う（ハードコード禁止）
- UIコピーに感嘆符（！）を使わない
- テストを含める（対象ファイル名.test.ts）
- For You のコンテンツ取得は Phase B で実装するため、今フェーズでは `ForYouGate` コンポーネントを表示するだけでよい
- 無限スクロールを実装しない（FlatList の `onEndReached` を使わない）

---

## 詳細仕様

### 1. DBスキーマ (`20260401000001_create_curated_content.sql`)

```sql
-- 承認プール: 編集部が承認したコンテンツの蓄積
CREATE TABLE curated_content (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feed_content_id UUID REFERENCES feed_content(id) ON DELETE CASCADE,
  theme         TEXT NOT NULL CHECK (theme IN ('seasonal', 'international', 'technique', 'special')),
  approved_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_by   TEXT,                    -- 承認者（初期はメモ用途のみ）
  note          TEXT,                    -- 選定理由（店主の言葉）
  used_weeks    TEXT[] DEFAULT '{}',     -- 使用済み週 ('2026-W14' 形式)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 週次ピック: 各週に表示するコンテンツ（承認プールから自動選出）
CREATE TABLE curated_weekly_picks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  week_label      TEXT NOT NULL,         -- 'YYYY-WNN' 形式（例: '2026-W15'）
  theme           TEXT NOT NULL CHECK (theme IN ('seasonal', 'international', 'technique', 'special')),
  curated_content_id UUID REFERENCES curated_content(id) ON DELETE CASCADE,
  display_order   INT NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (week_label, theme, curated_content_id)
);

-- インデックス
CREATE INDEX idx_curated_content_theme     ON curated_content(theme);
CREATE INDEX idx_curated_content_used      ON curated_content USING GIN(used_weeks);
CREATE INDEX idx_weekly_picks_week_theme   ON curated_weekly_picks(week_label, theme);

-- RLS
ALTER TABLE curated_content       ENABLE ROW LEVEL SECURITY;
ALTER TABLE curated_weekly_picks  ENABLE ROW LEVEL SECURITY;

-- 読み取りは全認証ユーザーに許可（編集はサービスロールのみ）
CREATE POLICY "curated_content_read"      ON curated_content       FOR SELECT TO authenticated USING (true);
CREATE POLICY "curated_weekly_picks_read" ON curated_weekly_picks  FOR SELECT TO authenticated USING (true);
```

---

### 2. APIエンドポイント (`apps/api/src/routes/discovery.ts`)

```typescript
// GET /api/discovery/themes
// 今週の4テーマコンテンツを一括取得する

// レスポンス型（apps/api/src/types/discovery.ts に定義）
export interface ThemeContent {
  theme: 'seasonal' | 'international' | 'technique' | 'special';
  themeLabel: string;           // 「旬の一皿」「異国の食卓」「今月の一手」「誰かのための一品」
  weekLabel: string;            // '2026-W15'
  items: CuratedItem[];         // 最大5件
}

export interface CuratedItem {
  id: string;
  feedContentId: string;
  title: string;
  thumbnailUrl: string;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  sourceType: 'youtube' | 'instagram';
  note: string | null;          // 選定理由（店主の一言）
  isFirstChallenge: boolean;    // ユーザーの未調理ジャンル判定（Phase Bで本実装、今は常にfalse）
}

export interface DiscoveryThemesResponse {
  themes: ThemeContent[];
  weekLabel: string;
}
```

処理フロー:
1. 現在の週ラベル（`YYYY-WNN`）を計算する
2. `curated_weekly_picks` から今週分を4テーマ分取得
3. `curated_weekly_picks` が空（ピックアップ未実行）の場合は週次ピックジョブをその場でトリガーして再取得
4. `feed_content` と JOIN してレスポンス形式に変換して返す

themeLabel のマッピング:
```typescript
const THEME_LABELS: Record<string, string> = {
  seasonal:      '旬の一皿',
  international: '異国の食卓',
  technique:     '今月の一手',
  special:       '誰かのための一品',
};
```

---

### 3. 週次ピックアップジョブ (`apps/api/src/jobs/weeklyPickJob.ts`)

毎週月曜 6:00 JST（`0 21 * * 0` UTC）に実行する。既存の BullMQ + Upstash Redis 構成に乗せる。

処理フロー:
1. 現在の週ラベルを計算する
2. 既に今週分のピックが存在する場合はスキップ
3. テーマごとに以下を実行:
   a. `curated_content` から `theme` が一致し `used_weeks` に今週ラベルが含まれていないものを取得
   b. `display_order` 順でソート（同順の場合は `approved_at` 降順で新しいものを優先）
   c. 上位5件を選出
   d. `curated_weekly_picks` に INSERT
   e. `curated_content.used_weeks` に今週ラベルを追加
4. 5件に満たない場合（プール不足）は `console.warn` でアラートを出す

```typescript
export interface WeeklyPickJobData {
  triggeredBy: 'cron' | 'manual' | 'on_demand';
  weekLabel?: string; // 指定時はその週を処理（省略時は現在週）
}
```

手動実行スクリプトも用意する:
```bash
pnpm pick:weekly           # 今週分を生成
pnpm pick:weekly --week 2026-W16  # 特定週を生成
```

---

### 4. モバイルUI

#### `ThemeTabBar.tsx`

```typescript
interface ThemeTabBarProps {
  selectedTheme: ThemeKey | 'for_you';
  onSelect: (theme: ThemeKey | 'for_you') => void;
  isPremium: boolean;
}

type ThemeKey = 'seasonal' | 'international' | 'technique' | 'special';
```

- タブ順: `for_you` → `seasonal` → `international` → `technique` → `special`
- `for_you` かつ `isPremium === false` の場合: タブラベル右端に 🔒 を表示
- 選択中タブ: `colors.espresso` 背景 / `colors.cream` 文字
- 非選択タブ: `colors.cream` 背景 / `colors.honey` 枠線 / `colors.espresso` 文字
- 横スクロール（ScrollView + horizontal）

#### `CuratedGrid.tsx`

```typescript
interface CuratedGridProps {
  items: CuratedItem[];
  theme: ThemeKey;
  weekLabel: string;
  onPressItem: (item: CuratedItem) => void;
  onPressBookmark: (item: CuratedItem) => void;
}
```

- FlatList を `numColumns={2}` で使用
- `scrollEnabled={false}`（親スクリーンのScrollViewでスクロールする）
- セクションヘッダー（テーマ名 + 「今週」バッジ）を ListHeaderComponent に配置
- フッターに週末わりメッセージを ListFooterComponent に配置
- 無限スクロールは実装しない（`onEndReached` 不使用）

#### `CuratedCard.tsx`

```typescript
interface CuratedCardProps {
  item: CuratedItem;
  onPress: () => void;
  onPressBookmark: () => void;
}
```

- サイズ: `(screenWidth - 10 * 2 - 6) / 2` の正方形（padding 10px, gap 6px）
- border-radius: 8px, border: 0.5px `colors.honey`
- 「✦ 初挑戦」バッジ: `item.isFirstChallenge === true` のときのみ左上に表示
  - Ochre背景・Cream文字・8px・border-radius 4px

#### `ForYouGate.tsx`

```typescript
interface ForYouGateProps {
  onPressCTA: () => void;
}
```

- フルスクリーン表示（タブコンテンツエリア全体を占有）
- 本文: 「あなたの好みに合わせて、毎週新しいレシピを探してきます。」
- サブテキスト: 「保存・調理のパターンから、あなたに合いそうなものを選んでいきます。」
- CTA: 「試してみる」ボタン（Espresso背景・Cream文字・full width）

#### `DiscoverScreen.tsx` の変更

既存のマソンリーフィードを削除し、以下の構成に変更する:

```typescript
// 変更前: タグ横スクロール + FlatList（マソンリー）
// 変更後: ThemeTabBar + ScrollView > CuratedGrid or ForYouGate
```

`useDiscovery` フック経由でデータ取得。`GET /api/discovery/themes` を呼ぶ。

---

## テスト

### APIテスト (`apps/api/src/routes/__tests__/discovery.test.ts`)
- 正常系: 今週分のピックが取得できること
- ピック未生成時: オンデマンドピックが実行されること
- プール不足時: 存在する件数分だけ返ること（エラーにならない）

### ジョブテスト (`apps/api/src/jobs/__tests__/weeklyPickJob.test.ts`)
- 正常系: 4テーマ × 5件のピックが生成されること
- 重複実行: 今週分が既にある場合はスキップされること
- プール不足: 5件未満でも存在分を使用し `console.warn` が呼ばれること
- `used_weeks` が正しく更新されること

### UIテスト (`apps/mobile/src/components/discovery/__tests__/`)
- `ThemeTabBar`: タブ選択で `onSelect` が呼ばれること・非Premiumで 🔒 が表示されること
- `CuratedGrid`: 10件を超えても表示されないこと・週末わりメッセージが表示されること
- `ForYouGate`: `onPressCTA` が呼ばれること

---

## 環境変数

追加不要（既存の `SUPABASE_*` と `UPSTASH_REDIS_*` を使用する）

---

## Expected output

実装完了後に機能する状態:

```bash
# マイグレーション適用
supabase db push
# → curated_content, curated_weekly_picks テーブルが作成される

# 週次ピック手動実行
pnpm pick:weekly
# → curated_content にデータがあれば curated_weekly_picks に今週分が生成される

# モバイルアプリ
pnpm --filter mobile dev
# → 発見タブがテーマタブ + 有限グリッドで表示される
# → For You タブはゲート画面（非Premiumユーザー）

# テスト
pnpm --filter api test discovery
pnpm --filter mobile test discovery
# → すべてパス

# 型チェック
pnpm typecheck
# → エラーなし
```

---

## 実装メモ（Cursorへの補足）

承認プール（`curated_content`）の初期データは `pnpm ingest:feed` でインジェスト済みの `feed_content` から手動で選んでINSERTする。マイグレーションでシードは入れない（本番DBへの不用意な適用を防ぐため）。

初期データ投入の手順:
```sql
-- feed_content から承認プールに手動追加する例
INSERT INTO curated_content (feed_content_id, theme, note, approved_by)
SELECT id, 'seasonal', '春キャベツとアサリの組み合わせはこの時期だけの発見がある。', 'aki'
FROM feed_content
WHERE source_url = 'https://www.youtube.com/watch?v=XXXXX';
```
