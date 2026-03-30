import React from 'react';
import { StyleSheet, ScrollView, Pressable, View, Text } from 'react-native';
import { colors, spacing, radius } from '@uchimise/tokens';
import type { ThemeKey } from '../../types/discovery';

interface ThemeTabBarProps {
  selectedTheme: ThemeKey | 'for_you';
  onSelect: (theme: ThemeKey | 'for_you') => void;
  isPremium: boolean;
}

const THEME_LABELS: Record<ThemeKey | 'for_you', string> = {
  for_you: 'For You',
  seasonal: '旬の一皿',
  international: '異国の食卓',
  technique: '今月の一手',
  special: '誰かのための一品',
};

const THEME_ORDER: (ThemeKey | 'for_you')[] = ['for_you', 'seasonal', 'international', 'technique', 'special'];

export function ThemeTabBar({
  selectedTheme,
  onSelect,
  isPremium,
}: ThemeTabBarProps): JSX.Element {
  return (
    <ScrollView
      style={styles.container}
      horizontal
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
    >
      {THEME_ORDER.map(theme => {
        const isSelected = selectedTheme === theme;
        const isLockedForYou = theme === 'for_you' && !isPremium;

        return (
          <Pressable
            key={theme}
            style={[
              styles.tab,
              isSelected
                ? styles.tabSelected
                : styles.tabUnselected,
            ]}
            onPress={() => onSelect(theme)}
            disabled={isLockedForYou}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected, disabled: isLockedForYou }}
          >
            <Text
              style={[
                styles.tabLabel,
                isSelected ? styles.tabLabelSelected : styles.tabLabelUnselected,
              ]}
            >
              {THEME_LABELS[theme]}
            </Text>
            {isLockedForYou && (
              <Text style={styles.lockIcon}>🔒</Text>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.cream,
  },
  tab: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginRight: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 0.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  tabSelected: {
    backgroundColor: colors.espresso,
    borderColor: colors.espresso,
  },
  tabUnselected: {
    backgroundColor: colors.cream,
    borderColor: colors.honey,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '500',
    whiteSpace: 'nowrap',
  },
  tabLabelSelected: {
    color: colors.cream,
  },
  tabLabelUnselected: {
    color: colors.espresso,
  },
  lockIcon: {
    fontSize: 14,
  },
});
