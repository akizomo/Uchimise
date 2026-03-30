import { router } from 'expo-router';
import React from 'react';
import {
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing } from '@uchimise/tokens';
import { Button, useTheme } from '@uchimise/ui';

import { CookingTime, useOnboarding } from '@/src/contexts/OnboardingContext';

interface TimeCard {
  value: CookingTime;
  label: string;
  description: string;
  emoji: string;
}

const TIME_CARDS: TimeCard[] = [
  {
    value: '15min',
    label: '15分以内',
    description: 'さっと作れるものが多い',
    emoji: '⚡',
  },
  {
    value: '30min',
    label: '30分前後',
    description: 'ちゃんと作りたい日に',
    emoji: '🕐',
  },
  {
    value: 'relaxed',
    label: 'じっくり',
    description: '週末や時間があるときに',
    emoji: '🌿',
  },
];

export default function CookingTimeScreen() {
  const theme = useTheme();
  const { preferences, setCookingTime } = useOnboarding();

  const handleNext = () => {
    router.push('/(onboarding)/disliked-ingredients');
  };

  const handleSkip = () => {
    router.push('/(onboarding)/disliked-ingredients');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bgPrimary }]}>
      {/* Progress bar */}
      <View style={styles.progressRow}>
        <View style={[styles.progressTrack, { backgroundColor: theme.separator }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.ochre, width: `${(2 / 3) * 100}%` },
            ]}
          />
        </View>
        <Text style={[styles.progressLabel, { color: theme.labelSecondary }]}>2 / 3</Text>
      </View>

      <View style={styles.content}>
        <Text style={[styles.heading, { color: theme.label }]}>
          よく作る料理の時間帯は？
        </Text>
        <Text style={[styles.sub, { color: theme.labelSecondary }]}>
          いつもの調理時間を教えてください。
        </Text>

        <View style={styles.cards}>
          {TIME_CARDS.map((card) => {
            const selected = preferences.cookingTime === card.value;
            return (
              <Pressable
                key={card.value}
                onPress={() => setCookingTime(card.value)}
                style={[
                  styles.card,
                  {
                    backgroundColor: selected ? theme.tintSubtle : theme.bgSecondary,
                    borderColor: selected ? colors.honey : theme.separator,
                    borderWidth: selected ? 1 : 0.5,
                  },
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={styles.cardEmoji}>{card.emoji}</Text>
                <View style={styles.cardText}>
                  <Text style={[styles.cardLabel, { color: theme.label }]}>
                    {card.label}
                  </Text>
                  <Text style={[styles.cardDescription, { color: theme.labelSecondary }]}>
                    {card.description}
                  </Text>
                </View>
                {/* Selection indicator */}
                <View
                  style={[
                    styles.radio,
                    {
                      borderColor: selected ? colors.ochre : theme.separator,
                      backgroundColor: selected ? colors.ochre : 'transparent',
                    },
                  ]}
                >
                  {selected && <View style={styles.radioDot} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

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
    flex: 1,
    paddingHorizontal: spacing.lg,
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
  cards: {
    gap: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    gap: spacing.md,
  },
  cardEmoji: {
    fontSize: 24,
    width: 32,
    textAlign: 'center',
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  cardLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '500',
  },
  cardDescription: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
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
