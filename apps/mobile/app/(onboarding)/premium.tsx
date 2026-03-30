import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing } from '@uchimise/tokens';
import { useTheme } from '@uchimise/ui';

import { useOnboarding } from '@/src/contexts/OnboardingContext';
import { supabase } from '@/src/lib/supabase';

interface FeatureItem {
  icon: string;
  title: string;
  description: string;
}

const FEATURES: FeatureItem[] = [
  {
    icon: '✦',
    title: 'あなた向けの週替わりレシピ',
    description: '保存・調理のパターンから、毎週あなたに合いそうなレシピを選んできます。',
  },
  {
    icon: '⟳',
    title: '代替食材の提案',
    description: '手元にない食材があっても、似た食材への置き換えを案内します。',
  },
  {
    icon: '◈',
    title: '食材の使い切り提案',
    description: '近日公開予定。余りがちな食材の活用レシピをお届けします。',
  },
];

export default function PremiumScreen() {
  const theme = useTheme();
  const { preferences, reset } = useOnboarding();
  const [isLoading, setIsLoading] = useState(false);

  const saveAndContinue = async (startTrial: boolean) => {
    setIsLoading(true);
    try {
      await supabase.auth.updateUser({
        data: {
          onboarding_completed: true,
          preferences: {
            genres: preferences.genres,
            cookingTime: preferences.cookingTime,
            dislikedIngredients: preferences.dislikedIngredients,
          },
          ...(startTrial ? { trial_started_at: new Date().toISOString() } : {}),
        },
      });
    } catch {
      // Proceed even if metadata save fails — can retry later
    } finally {
      setIsLoading(false);
    }
    router.push('/(onboarding)/complete');
  };

  const handleTrial = () => saveAndContinue(true);
  const handleSkip = () => saveAndContinue(false);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bgPrimary }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Badge */}
        <View style={styles.badgeRow}>
          <View style={[styles.badge, { backgroundColor: colors.ochre }]}>
            <Text style={styles.badgeLabel}>PREMIUM</Text>
          </View>
        </View>

        <Text style={[styles.heading, { color: theme.label }]}>
          あなたの棚を、もっと育てませんか。
        </Text>
        <Text style={[styles.sub, { color: theme.labelSecondary }]}>
          保存・調理のパターンから、あなたに合いそうなレシピを毎週選んできます。
        </Text>

        {/* Feature cards */}
        <View style={styles.features}>
          {FEATURES.map((feature) => (
            <View
              key={feature.title}
              style={[
                styles.featureCard,
                {
                  backgroundColor: theme.bgSecondary,
                  borderColor: theme.separator,
                },
              ]}
            >
              <Text style={[styles.featureIcon, { color: colors.ochre }]}>
                {feature.icon}
              </Text>
              <View style={styles.featureText}>
                <Text style={[styles.featureTitle, { color: theme.label }]}>
                  {feature.title}
                </Text>
                <Text style={[styles.featureDescription, { color: theme.labelSecondary }]}>
                  {feature.description}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Trial note */}
        <Text style={[styles.trialNote, { color: theme.labelTertiary }]}>
          トライアル終了後は自動更新されません。
        </Text>
      </ScrollView>

      {/* Footer CTAs */}
      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        {/* Primary CTA — Ochre background */}
        <Pressable
          onPress={handleTrial}
          disabled={isLoading}
          style={({ pressed }) => [
            styles.trialButton,
            {
              backgroundColor: pressed ? colors.honey : colors.ochre,
              opacity: isLoading ? 0.6 : 1,
            },
          ]}
          accessibilityRole="button"
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={colors.cream} />
          ) : (
            <Text style={styles.trialButtonLabel}>1週間無料で試してみる</Text>
          )}
        </Pressable>

        {/* Skip */}
        <Pressable
          onPress={handleSkip}
          disabled={isLoading}
          style={styles.skipButton}
          accessibilityRole="button"
        >
          <Text style={[styles.skipLabel, { color: theme.labelTertiary }]}>あとで</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  badgeRow: {
    marginBottom: spacing.lg,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeLabel: {
    fontFamily: fontFamily.body,
    fontSize: 10,
    fontWeight: '700',
    color: colors.cream,
    letterSpacing: 1,
  },
  heading: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.lg,
    fontWeight: '500',
    lineHeight: 28,
    marginBottom: spacing.sm,
  },
  sub: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
  features: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 0.5,
    gap: spacing.md,
  },
  featureIcon: {
    fontSize: 18,
    width: 24,
    textAlign: 'center',
    marginTop: 1,
  },
  featureText: {
    flex: 1,
    gap: 3,
  },
  featureTitle: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '500',
  },
  featureDescription: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    lineHeight: 17,
  },
  trialNote: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: spacing.sm,
  },
  trialButton: {
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  trialButtonLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '500',
    color: colors.cream,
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
