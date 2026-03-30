import { useState, useEffect, useCallback } from 'react';
import type { ThemeContent, DiscoveryThemesResponse } from '../types/discovery';

interface UseDiscoveryReturn {
  themes: ThemeContent[];
  weekLabel: string;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useDiscovery(): UseDiscoveryReturn {
  const [themes, setThemes] = useState<ThemeContent[]>([]);
  const [weekLabel, setWeekLabel] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchThemes = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/discovery/themes');

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const json = await response.json() as { success: boolean; data?: DiscoveryThemesResponse };

      if (!json.success || !json.data) {
        throw new Error('Failed to fetch discovery themes');
      }

      setThemes(json.data.themes);
      setWeekLabel(json.data.weekLabel);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
      setThemes([]);
      setWeekLabel('');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchThemes();
  }, [fetchThemes]);

  return {
    themes,
    weekLabel,
    isLoading,
    error,
    refetch: fetchThemes,
  };
}
