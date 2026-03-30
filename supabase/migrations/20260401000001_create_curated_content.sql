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
