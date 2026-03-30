import { router } from 'expo-router';
import React from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing } from '@uchimise/tokens';
import { Button, useTheme } from '@uchimise/ui';

import { useOnboarding } from '@/src/contexts/OnboardingContext';

const GENRES = [
  '和食',
  '中華',
  'イタリアン',
  'フレンチ',
  'アジア料理',
  '韓国料理',
  'メキシカン',
  '揚げもの',
  '鍋・煮込み',
  '麺・パスタ',
  'スープ・汁物',
];

export default function GenresScreen() {
  const theme = useTheme();
  const { preferences, setGenres } = useOnboarding();

  const toggle = (genre: string) => {
    const current = preferences.genres;
    if (current.includes(genre)) {
      setGenres(current.filter((g) => g !== genre));
    } else {
      setGenres([...current, genre]);
    }
  };

  const handleNext = () => {
    router.push('/(onboarding)/cooking-time');
  };

  const handleSkip = () => {
    router.push('/(onboarding)/cooking-time');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bgPrimary }]}>
      {/* Progress bar */}
      <View style={styles.progressRow}>
        <View style={[styles.progressTrack, { backgroundColor: theme.separator }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.ochre, width: `${(1 / 3) * 100}%` },
            ]}
          />
        </View>
        <Text style={[styles.progressLabel, { color: theme.labelSecondary }]}>1 / 3</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.heading, { color: theme.label }]}>
          好きなジャンルを教えてください。
        </Text>
        <Text style={[styles.sub, { color: theme.labelSecondary }]}>
          複数選んでもかまいません。
        </Text>

        <View style={styles.chips}>
          {GENRES.map((genre) => {
            const selected = preferences.genres.includes(genre);
            return (
              <Pressable
                key={genre}
                onPress={() => toggle(genre)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? theme.tintSubtle : 'transparent',
                    borderColor: selected ? theme.tint : theme.separator,
                  },
                ]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: selected }}
              >
                <Text
                  style={[
                    styles.chipLabel,
                    { color: selected ? colors.ochre : theme.labelSecondary },
                  ]}
                >
                  {genre}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        <Button
          label="次へ"
          variant="primary"
          onPress={handleNext}
        />
        <Pressable onPress={handleSkip} style={styles.skipButton} accessibilityRole="button">
          <Text style={[styles.skipLabel, { color: theme.labelTertiary }]}>
            あとで設定する
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  progressLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  heading: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.lg,
    fontWeight: '500',
    marginBottom: spacing.sm,
    lineHeight: 28,
  },
  sub: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    marginBottom: spacing.xl,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 0.5,
  },
  chipLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '400',
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  skipLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
  },
});
