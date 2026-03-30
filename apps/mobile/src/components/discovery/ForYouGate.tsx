import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { colors, spacing, radius } from '@uchimise/tokens';

interface ForYouGateProps {
  onPressCTA: () => void;
}

export function ForYouGate({ onPressCTA }: ForYouGateProps): JSX.Element {
  const { height: screenHeight } = useWindowDimensions();
  const minHeight = Math.max(screenHeight - 300, 400);

  return (
    <View style={[styles.container, { minHeight }]}>
      {/* イラストプレースホルダー */}
      <View style={styles.illustrationPlaceholder} />

      {/* メインテキスト */}
      <Text style={styles.mainText}>
        あなたの好みに合わせて、毎週新しいレシピを探してきます。
      </Text>

      {/* サブテキスト */}
      <Text style={styles.subText}>
        保存・調理のパターンから、あなたに合いそうなものを選んでいきます。
      </Text>

      {/* CTAボタン */}
      <Pressable
        style={styles.ctaButton}
        onPress={onPressCTA}
        accessibilityRole="button"
        accessibilityHint="プレミアムを試す"
      >
        <Text style={styles.ctaButtonText}>試してみる</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.cream,
  },
  illustrationPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.honey,
    marginBottom: spacing.lg,
  },
  mainText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.espresso,
    textAlign: 'center',
    marginBottom: spacing.md,
    lineHeight: 21,
  },
  subText: {
    fontSize: 11,
    color: colors.walnut,
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 16.5,
  },
  ctaButton: {
    width: '100%',
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.espresso,
  },
  ctaButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.cream,
    textAlign: 'center',
  },
});
