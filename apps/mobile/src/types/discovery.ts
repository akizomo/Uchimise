/**
 * Discovery types (duplicated from @uchimise/api for mobile)
 */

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
