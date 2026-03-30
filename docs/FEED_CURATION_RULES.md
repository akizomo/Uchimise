# フィードコンテンツ キュレーションルール

> Cursor実装向け仕様書 — 2026年3月
> 参照: `apps/api/src/services/feed/youtubeIngester.ts` / `diversify.ts`

---

## 設計思想

発見フィードは「バズ動画の集積」ではなく「物知りな店主の棚」として機能させる。
そのために「**何を入れるか**」ではなく「**何を入れないか**」を明確にする。

条件は3層で管理する:

```
Layer 1: Ingestion Filter   → YouTubeIngester でDBに入れる前にはじく
Layer 2: Serving Filter     → feed.ts でユーザーに返す前にはじく
Layer 3: Diversity Re-rank  → diversify.ts で並び順を調整する（実装済み）
```

---

## Layer 1: Ingestion Filter（取り込み時フィルター）

> `youtubeIngester.ts` の `fetchPlaylistItems` 後、upsert前に適用する。

### 1-A. 動画長（duration）

YouTube Data APIの `videos.list?part=contentDetails` で取得。
`playlistItems.list` と合わせて2ステップになるが、クォータコストは許容範囲。

```
必須条件:
  duration >= 1分00秒   （ショート・プレビュー動画を除外）
  duration <= 25分00秒  （長すぎて「今日作れそう」にならない）

例外:
  発酵・保存食チャンネル（マルカワみそ等）は <= 45分まで許容
  → feed_channels.json に "maxDurationMinutes": 45 フィールドを追加して対応
```

### 1-B. YouTube Shorts 除外

```
除外条件（いずれかを満たすもの）:
  - URL が /shorts/ を含む
  - duration < 60秒
  - タイトルに "#shorts" "#short" を含む（大文字小文字不問）
```

### 1-C. タイトルキーワードによる除外（非レシピコンテンツ除去）

```
以下のいずれかをタイトルに含む動画は除外:

食レポ・外食系:
  "食べてみた" "食べ比べ" "外食" "レストラン" "食べ歩き"
  "ランチ" （単独で出現する場合のみ）

商業・PR系:
  "PR" "AD" "プロモーション" "提供" （独立した単語として）
  ※ 「フライパンPR付き」のような埋め込みは除外しない

開封・購入系:
  "開封" "購入品" "業務スーパー" "コストコ" （単独での紹介動画）
  ※ "業務スーパーの食材で作る○○レシピ" は除外しない

その他:
  "大食い" "もぐもぐ" "VLOG" "Vlog" （料理レシピが主題でない）
```

### 1-D. 公開日フィルター

```
通常チャンネル:
  published_at >= 現在 - 180日（半年以内）

例外 — 発見価値が高いコンテンツの「定番」枠:
  feed_channels.json に "includeEvergreen": true を設定したチャンネルは
  published_at 制限なし（大使館シェフ・我が家の台湾料理等、更新頻度低め）

実装ポイント:
  全除外するのではなく、published_at が古い動画は
  scoring で discount をかける形でもよい（Cursor判断に委ねる）
```

---

## Layer 2: Serving Filter（配信時フィルター）

> `feed.ts` の `searchFeed()` 呼び出し後、レスポンス前に適用する。

### 2-A. 既保存コンテンツの除外

```typescript
// ユーザーが既に recipes テーブルに保存済みの source_url は非表示
// JOIN or サブクエリで除外する

SELECT fc.*
FROM feed_content fc
WHERE fc.source_url NOT IN (
  SELECT r.source_url
  FROM recipes r
  WHERE r.user_id = :userId
    AND r.source_url IS NOT NULL
)
```

### 2-B. 既表示コンテンツの降格（スキップではなく降格）

```
同一セッション内で既に返した feed_content.id は
次のページで再表示しない（cursor ベースのページネーションで自然に解決される）

週次レベルでの重複は許容する（ユーザーが保存しない ≠ 不要）
```

---

## Layer 3: 自動タグ補完（ingestion時・Enrichment）

> `youtubeIngester.ts` の upsert 前に、チャンネル固定タグに加算する。

タイトル文字列からルールベースでタグを自動付与する。
固定タグを上書きするのではなく、**union（追加）する**。

```typescript
function inferTagsFromTitle(title: string): string[] {
  const tags: string[] = [];

  // 時短シグナル
  if (/[5-9]分|1[0-5]分|時短|すぐできる|爆速/.test(title)) {
    tags.push('手軽に済ませたい');
  }

  // 作り置きシグナル
  if (/作り置き|常備菜|保存食|冷凍/.test(title)) {
    tags.push('作り置き');
  }

  // 旬シグナル（季節野菜・魚介）
  const shun = [
    'たけのこ','菜の花','ふきのとう','新玉ねぎ','そら豆',  // 春
    'ゴーヤ','とうもろこし','オクラ','枝豆',               // 夏
    'さつまいも','栗','秋鮭','松茸',                        // 秋
    'かぶ','白菜','大根','牡蠣','ブリ',                     // 冬
  ];
  if (shun.some((s) => title.includes(s))) {
    tags.push('今が旬');
  }

  // 初挑戦シグナル
  if (/はじめて|初めて|初挑戦|スパイスから|一から|入門/.test(title)) {
    tags.push('初めての食材');
    tags.push('作ったことのない調理法');
  }

  // 誰かに作るシグナル
  if (/おもてなし|ホームパーティー|記念日|誕生日|特別な/.test(title)) {
    tags.push('誰かに作りたい');
    tags.push('ちょっと特別に');
  }

  return [...new Set(tags)]; // 重複除去
}
```

---

## feed_channels.json 追加フィールド定義

`youtubeIngester.ts` が参照する新しいフィールド:

```typescript
interface YouTubeChannelConfig {
  channelId: string | null;
  handle: string;
  name: string;
  pattern: 'A' | 'B' | 'C' | 'D' | 'E';
  tags: string[];
  maxResults: number;
  active: boolean;

  // 以下を新規追加
  maxDurationMinutes?: number;   // デフォルト 25。発酵系は 45 等
  includeEvergreen?: boolean;    // true なら published_at フィルターなし
}
```

`feed_channels.json` の対象エントリを更新する（Cursor対応）:

| チャンネル | maxDurationMinutes | includeEvergreen |
|---|---|---|
| マルカワみそ公式 | 45 | false |
| 大使館シェフのおいしいレシピ | 30 | true |
| 我が家の台湾料理 Yuuka Chen | 30 | true |
| NHKきょうの料理 公式 | 30 | false |
| 白ごはん.com | 30 | false |
| その他 | 25（デフォルト）| false |

---

## 実装タスク（Cursor向け）

### 変更対象ファイル

```
apps/api/src/services/feed/
├── youtubeIngester.ts   → Layer 1 フィルター追加
│                          + inferTagsFromTitle() 追加
│                          + videos.list で duration 取得
├── vectorSearch.ts      → Layer 2 既保存除外クエリ追加
apps/api/src/data/
└── feed_channels.json   → maxDurationMinutes / includeEvergreen 追加
```

### 実装の優先順位

```
P0（フィード品質に直結・即対応）:
  ✅ YouTube Shorts 除外（duration < 60s / /shorts/ URL）
  ✅ 既保存コンテンツの除外（Layer 2）
  ✅ タイトルキーワード除外（食べてみた・大食い等）

P1（品質向上・次スプリントで対応）:
  ☐ duration 上限フィルター（videos.list 取得追加）
  ☐ 公開日フィルター（180日）
  ☐ inferTagsFromTitle() によるタグ補完

P2（後フェーズ）:
  ☐ ユーザー既表示履歴の降格ロジック
  ☐ エンゲージメントシグナル（再生数最低ライン）
```

### テスト追加

`__tests__/feedIngestionJob.test.ts` に以下ケースを追加:

```typescript
describe('Ingestion Filter', () => {
  test('Shorts（duration < 60s）は除外される');
  test('/shorts/ URLは除外される');
  test('「食べてみた」タイトルは除外される');
  test('evergreenチャンネルは180日フィルターが適用されない');
  test('inferTagsFromTitle: 「たけのこ」→「今が旬」タグが付く');
  test('inferTagsFromTitle: 「10分で」→「手軽に済ませたい」タグが付く');
});

describe('Serving Filter', () => {
  test('保存済みrecipesのURLはフィードから除外される');
});
```

---

## 判断しなかったこと（意図的な除外）

| 条件候補 | 採用しない理由 |
|---|---|
| 再生数の最低ライン | 新規チャンネル・大使館系の小規模アカウントを落としてしまう |
| いいね率フィルター | YouTube APIで取得できない（likes非公開化） |
| 字幕あり必須 | 大使館系・ディアスポラ系に字幕なしが多く、これらが発見価値の高いソース |
| コメント数フィルター | エンゲージメントが低くてもレシピ品質は高いケースがある |
