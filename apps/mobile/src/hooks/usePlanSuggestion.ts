import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '../lib/apiClient';

export type SuggestionCopyType = 'interval' | 'uncooked' | 'weekend' | 'time_of_day';

export const SUGGESTION_COPY: Record<SuggestionCopyType, string> = {
  interval:     '最近作っていなかった一品、いかがですか。',
  uncooked:     '棚に眠ったままの料理、そろそろいかがですか。',
  weekend:      '週末の夜に、じっくり作れる一品はいかがですか。',
  time_of_day:  '今夜は少し手をかけた料理にしてみませんか。',
};

export interface SuggestionRecipe {
  id: string;
  title: string;
  thumbnail_url: string | null;
  cook_time_minutes: number | null;
}

export interface SuggestionData {
  recipe: SuggestionRecipe;
  copyType: SuggestionCopyType;
  lastCookedAt: string | null;
}

interface SuggestionResponse {
  success: boolean;
  data: SuggestionData | null;
}

export function usePlanSuggestion() {
  return useQuery({
    queryKey: ['plan-suggestion'],
    queryFn: async () => {
      const result = await apiFetch<SuggestionResponse>('/api/meal-plans/suggestion');
      if (!result.success) throw new Error('Failed to fetch suggestion');
      return result.data;
    },
  });
}
