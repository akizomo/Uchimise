import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing, spring } from '@uchimise/tokens';
import { useTheme } from '@uchimise/ui';

export default function CompleteScreen() {
  const theme = useTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        ...spring.gentle,
      }),
    ]).start();
  }, []);

  const handleEnter = () => {
    router.replace('/(tabs)/discover');
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.espresso }]}
    >
      <Animated.View
        style={[styles.content, { opacity, transform: [{ translateY }] }]}
      >
        {/* Store illustration placeholder */}
        <View style={styles.illustration}>
          <Text style={styles.illustrationEmoji}>🏪</Text>
        </View>

        <Text style={styles.heading}>準備ができたら、{'\n'}扉を開けましょう。</Text>
        <Text style={styles.sub}>
          あなたの棚が待っています。
        </Text>
      </Animated.View>

      {/* Footer */}
      <View style={styles.footer}>
        <Pressable
          onPress={handleEnter}
          style={({ pressed }) => [
            styles.enterButton,
            {
              backgroundColor: pressed
                ? 'rgba(250,238,218,0.85)'
                : colors.cream,
            },
          ]}
          accessibilityRole="button"
        >
          <Text style={[styles.enterLabel, { color: colors.espresso }]}>
            はじめる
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
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  illustration: {
    width: 96,
    height: 96,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(250,238,218,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  illustrationEmoji: {
    fontSize: 48,
  },
  heading: {
    fontFamily: fontFamily.body,
    fontSize: 22,
    fontWeight: '500',
    color: colors.cream,
    textAlign: 'center',
    lineHeight: 33,
    marginBottom: spacing.md,
  },
  sub: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    color: colors.honey,
    textAlign: 'center',
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  enterButton: {
    borderRadius: radius.pill,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  enterLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '500',
  },
});
