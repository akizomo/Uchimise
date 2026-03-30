# PRD: 発見タブ フィード実装 v1
> 作成: 2026年3月23日 / 更新: 2026年3月23日

---

## 背景と現状把握

本PRDは以下の問題を一体的に扱う。

1. **発見タブで For You 以外のタグが空になっている**
2. **フィードコンテンツの材料・手順取得タイミング設計**
3. **タグ設計とキュレーションルールの確立**

コードベース調査により、問題の根本は以下の通り確認された：

- `feed_content` テーブルにプレースホルダーデータ（ダミー動画ID）しか入っていない
- `FEED_INGESTION_TASK.md` に実装タスクが定義されているが、`feedIngestionJob.ts` / `youtubeIngester.ts` が未実装
- `GET /api/feed?tags=さっぱりと` は正しく `overlaps('tags', tags)` で絞り込もうとしているが、絞り込む実コンテンツが存在しない

---

## 1. 問題の定義

### ユーザーが直面している問題

発見タブで「For You」以外のタグをタップしても、フィードが空のままになる。

**影響範囲:** 発見タブを使うすべてのユーザー（MVPテスト段階含む）

**未解決コスト:**
- タグ横スクロールUIが飾りになる
- For Youも保存レシピ3件未満では時系列フォールバックになるため、新規ユーザーには無関係なコンテンツが表示される
- ユーザーの「発見体験」がなく、コンセプト検証ができない

### 連動する設計問題

フィードに実コンテンツが入ったとき、ユーザーがレシピ詳細を開くと材料・手順がない状態になる。`feed_content` はタイトル・サムネイル・URLのみを保持しており、材料・手順は `recipes` テーブルにのみ存在する（ユーザーが保存後にPhase 2が走る）。

---

## 2. ゴール

| # | ゴール | 計測方法 |
|---|---|---|
| G1 | For You 以外の全タグでコンテンツが表示される | 各タグ ≥ 10件の `feed_content` 行（`phase2_status = 'done'`） |
| G2 | 発見フィードに実際のYouTube動画が並ぶ | 実URL行数 ≥ 100件（インジェスト後） |
| G3 | フィードのコンテンツが毎週自動更新される | cronジョブが月曜5:00JSTに正常実行 |
| G4 | レシピ詳細を開いた瞬間に材料・手順が表示される | Phase 2待機スピナー表示頻度 = 0%（キュレーションコンテンツ） |
| G5 | For Youフィードの推薦が機能する | embedding similarity score > 0.5（保存3件以上ユーザー） |

## 3. 非ゴール（このバージョンでは対応しない）

| # | 非ゴール | 理由 |
|---|---|---|
| NG1 | Instagramソースのインジェスト | APIアクセス制約が大きい。YouTubeだけで十分なコンテンツ量 |
| NG2 | ユーザー間のソーシャルフィード | キュレーション品質を優先。v2以降で検討 |
| NG3 | 発見フィードのパーソナライズ高度化 | pgvectorの基本実装が先。保存データ蓄積後に設計 |
| NG4 | 管理画面からのフィードコンテンツ管理UI | Phase 1ではスクリプト手動実行とDBで管理 |
| NG5 | 再生数・いいね率によるフィルタリング | 小規模チャンネル・大使館系を落としてしまう。レシピ品質とエンゲージメントは相関しない |

---

## 4. タグ設計

### 設計思想

発見タブのタグは**検索フィルター**ではなく**気分のスイッチ**として機能させる。ユーザーが「今どっちの気分か」を瞬時に判断できる軸を持つことが重要。

2つの基本軸で整理する：

```
軸1（ハレとケ）:   毎日食べたい  ←─────────→  ちょっと特別に
軸2（知と未知）:  （馴染みの料理）←─────────→  未知の国の料理
補助軸（季節）:                              今が旬
```

### MVPタグセット（確定）

**For You + 4タグ**を初期リリースとする。

| タグ | 役割 | 対応チャンネル数 | 初回取得見込 |
|---|---|---|---|
| **毎日食べたい**（新設） | ケの軸アンカー。平日の夕食・家庭料理 | 5ch（要JSON更新） | ~17件 |
| **ちょっと特別に** | ハレの軸アンカー。週末・来客・手間をかける料理 | 8ch | ~20件 |
| **未知の国の料理** | 未知軸。異国の料理・珍しい食材・スパイス | 4ch | ~11件 |
| **今が旬** | 季節軸。旬の食材を使ったレシピ | 4ch | ~9件 |

### 既存タグの扱い（確定）

| タグ | 扱い | 理由 |
|---|---|---|
| さっぱりと | 保留（P1以降） | 体調軸はスイッチより検索向き。コンテンツ量は十分だが体験の主軸になりにくい |
| 手軽に済ませたい | 廃止 | 「毎日食べたい」に内包される。条件であってスイッチではない |
| しっかり食べたい | 廃止 | バズレシピ1チャンネルのみ。コンテンツ薄 |
| 週末の昼に | 廃止 | 時間帯条件は週5日は無関係。「ちょっと特別に」で意図が伝わる |
| 初めての食材 | 廃止 | 「未知の国の料理」と紐づくチャンネルが完全重複 |
| 作ったことのない調理法 | 廃止 | 4件・2チャンネルで薄い。「課題」に聞こえてスイッチにならない |
| 誰かに作りたい | 保留 | チャンネルが増えたら復活候補。現在2チャンネル・5件のみ |

### タグの段階的公開

タグは `discover_tags.json`（新規作成）で `visible` フラグを管理し、コンテンツが十分に蓄積されてからUIに表示する。

```json
// apps/api/src/data/discover_tags.json（新規）
[
  { "key": "毎日食べたい",     "visible": true,  "minContentCount": 10 },
  { "key": "ちょっと特別に",   "visible": true,  "minContentCount": 10 },
  { "key": "未知の国の料理",   "visible": true,  "minContentCount": 10 },
  { "key": "今が旬",           "visible": true,  "minContentCount": 8  },
  { "key": "さっぱりと",       "visible": false, "minContentCount": 15 },
  { "key": "誰かに作りたい",   "visible": false, "minContentCount": 15 }
]
```

---

## 5. タグ付けの3層構造

各レシピのタグは3つのソースを union して `feed_content.tags` に格納する。

```
① チャンネル固定タグ（feed_channels.json）
      ↓ + union
② タイトルルールタグ（inferTagsFromTitle / ingestion時）
      ↓ + union
③ LLM推論タグ（Phase 2 / 材料・手順と同時抽出）
      ↓
  feed_content.tags に格納
```

### ② タイトルルールタグ（`inferTagsFromTitle`）

ingestion時にチャンネル固定タグに加算する。チャンネル単位では捉えられない個別動画の性格を補完する。

```typescript
function inferTagsFromTitle(title: string): string[] {
  const tags: string[] = [];

  if (/[5-9]分|1[0-5]分|時短|すぐできる|爆速/.test(title)) {
    tags.push('毎日食べたい');
  }
  if (/作り置き|常備菜|保存食|冷凍/.test(title)) {
    tags.push('毎日食べたい');
  }
  const shun = [
    'たけのこ','菜の花','ふきのとう','新玉ねぎ','そら豆',
    'ゴーヤ','とうもろこし','オクラ','枝豆',
    'さつまいも','栗','秋鮭','松茸',
    'かぶ','白菜','大根','牡蠣','ブリ',
  ];
  if (shun.some((s) => title.includes(s))) {
    tags.push('今が旬');
  }
  if (/おもてなし|ホームパーティー|記念日|誕生日|特別な/.test(title)) {
    tags.push('ちょっと特別に');
  }

  return [...new Set(tags)];
}
```

### ③ LLM推論タグ（Phase 2と同時）

Phase 2のLLM呼び出しに追加するだけで実装コストはほぼゼロ。チャンネルの「性格」ではなく**個別動画の内容**を元にタグを付けられるため精度が大幅に上がる。

（例：バズレシピ = `毎日食べたい` チャンネルだが「至高のカルボナーラ」は `ちょっと特別に` に分類される）

```typescript
const SYSTEM_PROMPT = `
以下を抽出してください：
1. 材料リスト（name, amount）
2. 手順リスト（stepNumber, description）
3. 調理時間（分）
4. 以下から当てはまるタグを選ぶ（複数可、なければ空配列）:
   ["毎日食べたい", "ちょっと特別に", "未知の国の料理", "さっぱりと", "今が旬"]

判断基準:
  毎日食べたい    → 平日の夕食に出せる、家庭料理、手軽、シンプルな食材
  ちょっと特別に  → 手間がかかる、来客・記念日向け、盛り付けが映える
  未知の国の料理  → 日本・韓国・中国以外の料理、珍しい食材・スパイス
  さっぱりと      → あっさり、野菜多め、胃に軽い、ヘルシー
  今が旬          → タイトル・材料に季節の食材が含まれる
`;
```

**注意:** 判断基準テキストは精度を見ながら育てていく運用が必要。最初は過剰にタグが付く方向に寄せ、フィードを見ながら絞る。

---

## 6. キュレーションルール（3層）

発見フィードは「バズ動画の集積」ではなく「物知りな店主の棚」として機能させる。「何を入れるか」ではなく**「何を入れないか」**を明確にする。

### Layer 1: Ingestion Filter（取り込み時）

`youtubeIngester.ts` の upsert 前に適用する。

**1-A. YouTube Shorts 除外（P0）**
```
除外条件（いずれかを満たすもの）:
  - URL が /shorts/ を含む
  - duration < 60秒
  - タイトルに "#shorts" "#short" を含む（大文字小文字不問）
```

**1-B. 動画長フィルター（P1）**

`videos.list?part=contentDetails` で duration を取得（playlistItems.list と合わせて2ステップ）。

```
通常チャンネル: 1分00秒 ≤ duration ≤ 25分00秒
例外チャンネル: feed_channels.json の maxDurationMinutes フィールドで上書き
  （マルカワみそ = 45分、大使館シェフ = 30分 等）
```

**1-C. タイトルキーワード除外（P0）**

```
食レポ・外食系:   "食べてみた" "食べ比べ" "外食" "食べ歩き" "ランチ"（単独）
商業・PR系:       "PR" "AD" "プロモーション" "提供"（独立単語）
                  ※「フライパンPR付き」のような埋め込みは除外しない
開封・購入系:     "開封" "購入品" "業務スーパー" "コストコ"（単独紹介動画）
                  ※「業務スーパーの食材で作る○○レシピ」は除外しない
その他:           "大食い" "もぐもぐ" "VLOG" "Vlog"
```

**1-D. 公開日フィルター（P1）**

```
通常チャンネル:     published_at >= 現在 - 180日
includeEvergreen: feed_channels.json に includeEvergreen: true を設定した
                  チャンネルは published_at 制限なし
                  （大使館シェフ・我が家の台湾料理等、更新頻度低め）
```

### Layer 2: Serving Filter（配信時）

`feed.ts` の searchFeed() 呼び出し後に適用する。

**2-A. Phase 2未完了コンテンツの除外（P0・確定）**

`phase2_status = 'done'` のみをフィードに返す。材料・手順が表示できないコンテンツはフィードに出さない。

```typescript
let query = supabase
  .from('feed_content')
  .select('*')
  .eq('phase2_status', 'done')  // ← 追加
  .order('published_at', { ascending: false })
  .limit(limit);
```

pgvectorパス（`search_feed_by_embedding` RPC）にも同様のフィルターを追加する。

**運用上の注意:** インジェスト後〜Phase 2完了まで新規コンテンツがフィードに表示されない期間が生まれる。cronを日曜深夜にずらすことで「月曜朝には表示済み」の状態を作れる。

**2-B. 既保存コンテンツの除外（P0）**

```sql
SELECT fc.*
FROM feed_content fc
WHERE fc.phase2_status = 'done'
  AND fc.source_url NOT IN (
    SELECT r.source_url
    FROM recipes r
    WHERE r.user_id = :userId
      AND r.source_url IS NOT NULL
  )
```

**2-C. 既表示コンテンツの降格（P2）**

cursor ベースのページネーションで自然に解決されるため、同一セッション内の重複は現状で対応済み。週次レベルの重複は許容する（ユーザーが保存しない ≠ 不要）。

### Layer 3: Diversity Re-rank

`diversify.ts` で実装済み。

---

## 7. Phase 2 パイプライン設計

### キューの分離（Q1 解決済み）

`feedPhase2Queue` と `recipePhase2Queue` は**別キュー**とする。

| | feedPhase2Queue | recipePhase2Queue |
|---|---|---|
| トリガー | インジェストジョブ完了後（週次バースト） | ユーザーが「棚に保存する」を押した瞬間 |
| 優先度 | 低（バックグラウンド） | 高（即時応答が必要） |
| concurrency | 3（LLMコスト抑制） | 5（UXに直結） |
| リトライ | 1時間後 → 24時間後 | 5秒後 → 30秒後 |
| 目的 | フィードコンテンツの事前処理 | ユーザーレシピの材料・手順表示 |

### フロー全体

```
インジェストジョブ（週次）
  ↓ YouTube動画メタデータ取得（playlistItems.list）
  ↓ Layer 1フィルター適用（Shorts・キーワード除外）
  ↓ inferTagsFromTitle() でタグ補完
  ↓ feed_content に upsert（phase2_status: 'pending'）
  ↓ feedPhase2Queue にキューイング

feedPhase2Worker
  ↓ 字幕・説明文を取得
  ↓ LLMで材料・手順・調理時間・追加タグを抽出
  ↓ embedding 生成
  ↓ feed_content を更新（phase2_status: 'done', materials, steps, tags union）

ユーザーが発見タブを開く
  ↓ GET /api/feed?tags=毎日食べたい
  ↓ phase2_status = 'done' のみ返す（Layer 2）
  ↓ 既保存除外（Layer 2）
  ↓ diversifyFeed（Layer 3）

ユーザーが「棚に保存する」を押す
  ↓ feed_content.materials / steps を recipes テーブルにコピー
  ↓ Phase 2 再実行不要
  ↓ ユーザー固有の代替食材設定などを recipes 側で管理
```

### DB変更（マイグレーション追加）

```sql
ALTER TABLE feed_content
  ADD COLUMN IF NOT EXISTS materials jsonb,
  ADD COLUMN IF NOT EXISTS steps jsonb,
  ADD COLUMN IF NOT EXISTS cook_time_minutes int,
  ADD COLUMN IF NOT EXISTS phase2_status text DEFAULT 'pending';
  -- 'pending' | 'done' | 'failed'

CREATE INDEX IF NOT EXISTS idx_feed_content_phase2_status
  ON feed_content (phase2_status);
```

### feed_channels.json 追加フィールド

```typescript
interface YouTubeChannelConfig {
  channelId: string | null;
  handle: string;
  name: string;
  pattern: 'A' | 'B' | 'C' | 'D' | 'E';
  tags: string[];
  maxResults: number;
  active: boolean;
  maxDurationMinutes?: number;   // デフォルト 25
  includeEvergreen?: boolean;    // デフォルト false
}
```

対象エントリの更新値:

| チャンネル | maxDurationMinutes | includeEvergreen |
|---|---|---|
| マルカワみそ公式 | 45 | false |
| 大使館シェフのおいしいレシピ | 30 | true |
| 我が家の台湾料理 Yuuka Chen | 30 | true |
| NHKきょうの料理 公式 | 30 | false |
| 白ごはん.com | 30 | false |
| その他 | 25（デフォルト） | false |

### 「毎日食べたい」タグの feed_channels.json 追加

新設タグのため、以下チャンネルに追加する：

```
料理研究家リュウジのバズレシピ、にぎりっ娘。、白ごはん.com、有賀薫、NHKきょうの料理 公式
```

---

## 8. ユーザーストーリー

**US-1 タグスイッチ**
「今日は毎日食べたい気分」のタグを選ぶと、平日の夕食に出せる家庭料理が並ぶ。「ちょっと特別に」を選ぶと週末向けのレシピに切り替わる。

**US-2 発見フィードからの詳細確認**
フィードのカードをタップすると、材料・手順が即座に表示される。保存前に「作れるかどうか」を確認できる。

**US-3 保存への自然な流れ**
「棚に保存する」を選ぶと、材料・手順がそのまま自分のレシピにコピーされる。Phase 2の再実行待ちが発生しない。

**US-4 For You フィードの精度**
レシピを3件以上保存したあと、For Youを開くと保存傾向に近いジャンルが優先表示される。

**US-5 自動更新（運用者）**
毎週月曜日に新しい動画が自動投入され、火曜朝には表示済みになる。

---

## 9. 要件定義

### P0（これなしにはリリースできない）

| 要件 | 内容 |
|---|---|
| P0-1 インジェストジョブ実装 | `FEED_INGESTION_TASK.md` の仕様に沿って `youtubeIngester.ts` / `feedIngestionJob.ts` / `ingestFeed.ts` を実装 |
| P0-2 Shorts・キーワード除外 | Layer 1フィルターのうち即効性の高いもの |
| P0-3 既保存コンテンツ除外 | Layer 2フィルター（`NOT IN recipes`） |
| P0-4 phase2_status フィルター | `done` のみフィードに返す。`failed` は非表示 |
| P0-5 feedPhase2Queue 実装 | インジェスト後に材料・手順・タグをLLMで抽出。既存の `phase2Queue` と別キュー |
| P0-6 タグ更新 | UIタグを5タグ（For You + 4）に絞る。`discover_tags.json` 新規作成 |
| P0-7 「毎日食べたい」タグ追加 | `feed_channels.json` の5チャンネルに追加 |
| P0-8 保存時コピーロジック | `feed_content.materials/steps` → `recipes` テーブルへのコピー |

### P1（次スプリントで対応）

| 要件 | 内容 |
|---|---|
| P1-1 duration フィルター | `videos.list` で動画長を取得し上限フィルター適用 |
| P1-2 公開日フィルター | 180日フィルター + `includeEvergreen` 例外 |
| P1-3 LLM推論タグ | Phase 2プロンプトにタグ分類を追加 |
| P1-4 Phase 2完了率モニタリング | インジェスト後の `done` 率をログ・アラートで把握 |
| P1-5 cold-start mix 調整 | 保存0件ユーザー向け `COLD_START_MIX = { A:0.3, B:0.15, C:0.1, D:0.35, E:0.1 }` |

### P2（v2以降）

- `✦ 初挑戦` バッジ（調理履歴×食材突合）
- `feed_content` embeddingを使った詳細画面内の類似レシピ推薦
- Instagram Basicインジェスト
- 管理画面からのチャンネル・タグ管理UI
- `今が旬` タグの旬カレンダー連動スコアリング

---

## 10. 成功指標

### 短期（インジェスト実行後1週間以内）

| 指標 | 目標値 |
|---|---|
| `feed_content` 実コンテンツ件数 | ≥ 100件 |
| タグ別コンテンツ件数（4タグ全て） | 各タグ ≥ 10件（`phase2_status = 'done'`） |
| Phase 2完了率 | ≥ 70% |
| cronジョブ成功 | エラーなし1回実行 |

### 中期（4週間後）

| 指標 | 目標値 |
|---|---|
| タグ選択率（For You以外） | タブ操作の ≥ 30% |
| 発見→保存コンバージョン | 詳細を開いたユーザーの ≥ 15% が保存 |
| Phase 2待機スピナー表示 | 実質0件 |

---

## 11. 未解決の問題

| # | 問い | 担当 | ブロッカーか |
|---|---|---|---|
| Q3 | `feed_content.materials` の食材名は日本語正規化（カタカナ統一など）が必要か | Engineering | No（P1後） |
| Q4 | 20チャンネル × `maxResults` 合計のクォータ試算（10,000units/day上限） | Engineering | Yes（実装前） |
| Q5 | `feed_content` に materials/steps を持たせると「保存せずに調理する」ユースケースが生まれる。v1で意図的に許容するか | Product | No |
| Q6 | LLMタグ推論の判断基準テキストの初期版をどう決めるか。最初のフィード確認後に調整フローが必要 | Product + Engineering | No |

---

## 12. 実装フェーズ

### Week 1: インジェスト基盤
- `youtubeIngester.ts` + `feedIngestionJob.ts` + `ingestFeed.ts` 実装
- Layer 1フィルター（P0）: Shorts除外・タイトルキーワード除外
- `feed_channels.json` 更新: `毎日食べたい` タグ追加・新フィールド追加
- `discover_tags.json` 新規作成
- DBマイグレーション: `phase2_status` / `materials` / `steps` カラム追加
- 手動 `pnpm ingest:feed` で実コンテンツ投入

### Week 2: Phase 2パイプライン
- `feedPhase2Queue` 実装（`recipePhase2Queue` と別キュー）
- Phase 2プロンプト: 材料・手順・タグ推論を同時抽出
- `feed.ts` Layer 2フィルター: `phase2_status = 'done'` + 既保存除外
- フロントエンド: 発見タブUIタグを5タグに変更
- 詳細画面: `feed_content.materials/steps` を参照するよう更新
- 保存時コピーロジック（`feed_content` → `recipes`）

### Week 3: 品質・運用
- P1対応（duration・公開日フィルター、LLMタグ推論、cold-start mix）
- Phase 2完了率モニタリング設定
- cronジョブ本番設定（日曜深夜 → 月曜朝表示を目標）

---

## 13. 参照ドキュメント

- `docs/FEED_INGESTION_TASK.md` — インジェストジョブの実装仕様（Cursor向け）
- `apps/api/src/data/feed_channels.json` — チャンネルマスター + タグマッピング
- `supabase/migrations/20260316000006_create_feed_content.sql` — テーブル定義
- `apps/api/src/routes/feed.ts` — フィードAPIエンドポイント
- `apps/api/src/services/feed/vectorSearch.ts` — pgvector類似検索ロジック
- `apps/api/src/services/feed/diversify.ts` — Layer 3多様性制御
- `CLAUDE.md` #発見タブ — UI仕様（タグ一覧・マソンリーフィード設計）
