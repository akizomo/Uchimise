import React, { createContext, useCallback, useContext, useState } from 'react';

export type CookingTime = '15min' | '30min' | 'relaxed' | null;

export interface OnboardingPreferences {
  genres: string[];
  cookingTime: CookingTime;
  dislikedIngredients: string[];
}

interface OnboardingContextValue {
  preferences: OnboardingPreferences;
  setGenres: (genres: string[]) => void;
  setCookingTime: (cookingTime: CookingTime) => void;
  setDislikedIngredients: (ingredients: string[]) => void;
  reset: () => void;
}

const defaultPreferences: OnboardingPreferences = {
  genres: [],
  cookingTime: null,
  dislikedIngredients: [],
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<OnboardingPreferences>(defaultPreferences);

  const setGenres = useCallback((genres: string[]) => {
    setPreferences((prev) => ({ ...prev, genres }));
  }, []);

  const setCookingTime = useCallback((cookingTime: CookingTime) => {
    setPreferences((prev) => ({ ...prev, cookingTime }));
  }, []);

  const setDislikedIngredients = useCallback((dislikedIngredients: string[]) => {
    setPreferences((prev) => ({ ...prev, dislikedIngredients }));
  }, []);

  const reset = useCallback(() => {
    setPreferences(defaultPreferences);
  }, []);

  return (
    <OnboardingContext.Provider
      value={{ preferences, setGenres, setCookingTime, setDislikedIngredients, reset }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) {
    throw new Error('useOnboarding must be used within OnboardingProvider');
  }
  return ctx;
}
