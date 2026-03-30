import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing } from '@uchimise/tokens';
import { Button, useTheme } from '@uchimise/ui';

import { useOnboarding } from '@/src/contexts/OnboardingContext';
import { supabase } from '@/src/lib/supabase';

export default function DislikedIngredientsScreen() {
  const theme = useTheme();
  const { preferences, setDislikedIngredients } = useOnboarding();
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<TextInput>(null);

  const addIngredient = (value: string) => {
    const trimmed = value.trim();
    if (trimmed && !preferences.dislikedIngredients.includes(trimmed)) {
      setDislikedIngredients([...preferences.dislikedIngredients, trimmed]);
    }
    setInputValue('');
  };

  const removeIngredient = (ingredient: string) => {
    setDislikedIngredients(preferences.dislikedIngredients.filter((i) => i !== ingredient));
  };

  const handleSubmitEditing = () => {
    if (inputValue.trim()) {
      addIngredient(inputValue);
    }
  };

  const handleNext = async () => {
    router.push('/(onboarding)/premium');
  };

  const handleSkip = () => {
    router.push('/(onboarding)/premium');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bgPrimary }]}>
      {/* Progress bar */}
      <View style={styles.progressRow}>
        <View style={[styles.progressTrack, { backgroundColor: theme.separator }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.ochre, width: '100%' },
            ]}
          />
        </View>
        <Text style={[styles.progressLabel, { color: theme.labelSecondary }]}>3 / 3</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.heading, { color: theme.label }]}>
          苦手な食材はありますか？
        </Text>
        <Text style={[styles.sub, { color: theme.labelSecondary }]}>
          レシピの提案に反映します。なければそのまま次へどうぞ。
        </Text>

        {/* Tag input area */}
        <Pressable
          style={[
            styles.tagArea,
            {
              backgroundColor: theme.bgSecondary,
              borderColor: theme.separator,
            },
          ]}
          onPress={() => inputRef.current?.focus()}
        >
          <View style={styles.tagList}>
            {preferences.dislikedIngredients.map((ingredient) => (
              <View
                key={ingredient}
                style={[styles.tag, { backgroundColor: theme.fillPrimary }]}
              >
                <Text style={[styles.tagLabel, { color: theme.label }]}>{ingredient}</Text>
                <Pressable
                  onPress={() => removeIngredient(ingredient)}
                  hitSlop={8}
                  accessibilityLabel={`${ingredient}を削除`}
                >
                  <Text style={[styles.tagRemove, { color: theme.labelTertiary }]}>×</Text>
                </Pressable>
              </View>
            ))}
            <TextInput
              ref={inputRef}
              value={inputValue}
              onChangeText={setInputValue}
              onSubmitEditing={handleSubmitEditing}
              placeholder="例：パクチー、レバー"
              placeholderTextColor={theme.labelPlaceholder}
              returnKeyType="done"
              blurOnSubmit={false}
              style={[styles.input, { color: theme.label }]}
            />
          </View>
        </Pressable>

        <Text style={[styles.hint, { color: theme.labelTertiary }]}>
          入力してReturnで追加できます。
        </Text>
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
  tagArea: {
    borderWidth: 0.5,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 80,
  },
  tagList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    gap: 4,
  },
  tagLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
  },
  tagRemove: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    lineHeight: 18,
  },
  input: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    minWidth: 120,
    paddingVertical: 2,
  },
  hint: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    marginTop: spacing.sm,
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
