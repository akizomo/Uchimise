export type ThemeKey = 'seasonal' | 'international' | 'technique' | 'special';

export interface CuratedItem {
  id: string;
  feedContentId: string;
  title: string;
  thumbnailUrl: string;
  cookTimeMinutes: number | null;
  sourceUrl: string;
  sourceType: 'youtube' | 'instagram';
  note: string | null;
  isFirstChallenge: boolean;
}

export interface ThemeContent {
  theme: ThemeKey;
  themeLabel: string;
  weekLabel: string;
  items: CuratedItem[];
}

export interface DiscoveryThemesResponse {
  themes: ThemeContent[];
  weekLabel: string;
}

export interface WeeklyPickJobData {
  triggeredBy: 'cron' | 'manual' | 'on_demand';
  weekLabel?: string;
}
