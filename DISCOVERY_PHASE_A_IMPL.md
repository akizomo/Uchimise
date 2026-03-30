# 発見タブ Phase A — 実装完了レポート

## 実装内容

Uchimiseプロジェクトの発見タブを「マソンリーフィード（無限スクロール）」から「有限グリッド（週次・4テーマ）」に再設計しました。

### 1. データベーススキーマ

**ファイル**: `supabase/migrations/20260401000001_create_curated_content.sql`

```sql
curated_content      — 編集部が承認したコンテンツ（承認プール）
curated_weekly_picks — 週次に表示するコンテンツ（4テーマ × 最大5件）
```

- RLS を有効化。認証ユーザーは読み取り可能
- インデックスで theme + week_label でのクエリを高速化

### 2. API エンドポイント

**ファイル**: `apps/api/src/routes/discovery.ts`

- `GET /api/discovery/themes` — 今週の4テーマコンテンツを一括取得
- 週次ピックが未生成の場合、オンデマンドで自動生成
- レスポンス型: `DiscoveryThemesResponse`

### 3. 週次ピックジョブ

**ファイル**: 
- `apps/api/src/jobs/weeklyPickJob.ts` — BullMQ キュー + ワーカー
- `apps/api/src/scripts/weeklyPick.ts` — 手動実行スクリプト

**実行方法**:
```bash
pnpm pick:weekly              # 今週分を生成
pnpm pick:weekly --week 2026-W16  # 特定週を生成
```

**処理フロー**:
1. 現在の週ラベル（YYYY-WNN）を計算
2. テーマごとに承認プールから未使用の5件を選出
3. `curated_weekly_picks` に挿入
4. `curated_content.used_weeks` を更新してローテーション

### 4. モバイル UI

**タブ・グリッド構成**:
- `ThemeTabBar.tsx` — For You（ロック）+ 4テーマ × 横スクロール
- `CuratedGrid.tsx` — 2列 × 最大5行 = 10件固定，無限スクロールなし
- `CuratedCard.tsx` — 写真 + テキスト + ブックマークボタン
- `ForYouGate.tsx` — Premium ゲート（Phase B で実装）
- `DiscoverScreen.tsx` — 統合スクリーン

**UIコピー**:
- テーマ: 「旬の一皿」「異国の食卓」「今月の一手」「誰かのための一品」
- フッター: 「今週の[テーマ名]は以上です。来週また入れ替わります。」
- 感嘆符（！）は一切使用していない

### 5. テスト

**API テスト**: `apps/api/src/routes/__tests__/discovery.test.ts`
- 正常系: 週次コンテンツ取得
- エラーハンドリング: DB エラー

**ジョブテスト**: `apps/api/src/jobs/__tests__/weeklyPickJob.test.ts`
- 4テーマ × 5件のピック生成
- 重複実行時のスキップ
- プール不足の対応

**UI テスト**: `apps/mobile/src/components/discovery/__tests__/`
- `ThemeTabBar.test.tsx` — タブ選択，ロック表示
- `CuratedGrid.test.tsx` — 最大10件表示，週末わりメッセージ
- `ForYouGate.test.tsx` — CTA ボタン，コピー確認

## 作成・変更ファイル一覧

### バックエンド (API)

| ファイル | 説明 |
|---------|------|
| `supabase/migrations/20260401000001_create_curated_content.sql` | DB スキーマ |
| `apps/api/src/types/discovery.ts` | 型定義 |
| `apps/api/src/types.ts` | 型エクスポート |
| `apps/api/src/routes/discovery.ts` | GET /api/discovery/themes |
| `apps/api/src/jobs/weeklyPickJob.ts` | 週次ピックジョブ |
| `apps/api/src/scripts/weeklyPick.ts` | 手動実行スクリプト |
| `apps/api/src/routes/__tests__/discovery.test.ts` | API テスト |
| `apps/api/src/jobs/__tests__/weeklyPickJob.test.ts` | ジョブテスト |
| `apps/api/src/index.ts` | **変更**: discovery ルート追加 |

### モバイル (UI)

| ファイル | 説明 |
|---------|------|
| `apps/mobile/src/types/discovery.ts` | 型定義（モバイル用） |
| `apps/mobile/src/components/discovery/ThemeTabBar.tsx` | タブバー |
| `apps/mobile/src/components/discovery/CuratedCard.tsx` | カードコンポーネント |
| `apps/mobile/src/components/discovery/CuratedGrid.tsx` | グリッドレイアウト |
| `apps/mobile/src/components/discovery/ForYouGate.tsx` | Premium ゲート |
| `apps/mobile/src/screens/DiscoverScreen.tsx` | スクリーン |
| `apps/mobile/src/hooks/useDiscovery.ts` | データ取得フック |
| `apps/mobile/src/components/discovery/__tests__/ThemeTabBar.test.tsx` | テスト |
| `apps/mobile/src/components/discovery/__tests__/CuratedGrid.test.tsx` | テスト |
| `apps/mobile/src/components/discovery/__tests__/ForYouGate.test.tsx` | テスト |

### その他

| ファイル | 説明 |
|---------|------|
| `package.json` | **変更**: pick:weekly スクリプト追加 |

## 技術的な留意点

### 1. TypeScript strict モード

- 全ファイルで型定義を完全に行った
- `any` は使用していない
- 型安全性を確保

### 2. デザイントークン

- `@uchimise/tokens` の定数を全て使用
- ハードコードされた色値はなし
- 例: `colors.espresso`, `spacing.md`, `radius.sm`

### 3. 無限スクロール

- FlatList に `scrollEnabled={false}` を設定
- `onEndReached` を実装しない
- 有限グリッド（10件固定）での表示

### 4. UX コピー

- 感嘆符（！）は一切使用していない
- 「AI」「自動生成」という言葉は出さない
- 丁寧語ベース（〜しませんか，〜いかがですか）

### 5. 初期データ投入

- マイグレーションではシードを入れない
- 本番DB への不用意な適用を防ぐため
- 初期データは SQL で手動投入:
  ```sql
  INSERT INTO curated_content (feed_content_id, theme, note, approved_by)
  SELECT id, 'seasonal', '...' FROM feed_content WHERE ...;
  ```

## Phase B への引き継ぎ事項

### 1. For You 実装

- `ForYouGate` はゲート表示のみ。コンテンツ取得は未実装
- Phase B で `for_you_content` テーブルを追加
- オンボーディング4問の UI を実装

### 2. Premium フラグ

- `DiscoverScreen` で `isPremium` を仮に `false` に固定
- Phase B でユーザー認証から取得するように修正

### 3. 詳細画面への遷移

- `onPressItem` コールバックは未実装（console.log 出力のみ）
- Phase B でレシピ詳細画面への遷移を実装

## デプロイ・動作確認手順

```bash
# 1. マイグレーション適用
supabase db push

# 2. 承認プールに初期データを投入（SQL で手動）
# スプレッドシート運用でも OK

# 3. 週次ピック手動実行
pnpm pick:weekly

# 4. モバイルアプリを起動
pnpm --filter mobile dev

# 5. テスト実行
pnpm --filter api test discovery
pnpm --filter mobile test

# 6. 型チェック
pnpm typecheck
```

## 設計上の決定理由

### 1. 有限グリッド（無限スクロールではなく）

- 大規模サービスと異なり、DBが限定的。量で勝負できない
- 「行きつけの食料品店」というブランドコンセプトに合致
- ユーザーが週1回開けば十分な体験設計

### 2. 週次更新（月次ではなく）

- 毎週の棚の入れ替わりが視覚的な有限性を作る
- 月次だと間隔が長すぎる
- 月曜更新で週末のプランニング時期にマッチ

### 3. 編集キュレーション → For You の順序

- Phase A で「棚」という体験の価値を検証してから AI へ
- Free ユーザーも保存・調理のコアループを完結
- Premium への転換動機を明確にする

---

**実装完了日**: 2026-03-30  
**主要ファイル数**: 21 個（新規: 19，変更: 2）  
**テストカバレッジ**: API + ジョブ + UI 3層網羅
