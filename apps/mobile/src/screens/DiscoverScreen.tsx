import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Text,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { colors, spacing } from '@uchimise/tokens';
import type { ThemeKey, CuratedItem } from '../types/discovery';
import { useDiscovery } from '../hooks/useDiscovery';
import { ThemeTabBar } from '../components/discovery/ThemeTabBar';
import { CuratedGrid } from '../components/discovery/CuratedGrid';
import { ForYouGate } from '../components/discovery/ForYouGate';

/**
 * 発見タブスクリーン
 * 編集キュレーション（有限グリッド）を表示
 */
export function DiscoverScreen(): JSX.Element {
  const [selectedTheme, setSelectedTheme] = useState<ThemeKey | 'for_you'>('seasonal');
  const { themes, weekLabel, isLoading, error, refetch } = useDiscovery();

  // 仮の Premium フラグ（Phase B で実装）
  const isPremium = false;

  const selectedThemeContent = themes.find(t => t.theme === selectedTheme);

  // For You タブを選択した場合
  if (selectedTheme === 'for_you') {
    return (
      <View style={styles.container}>
        <ThemeTabBar
          selectedTheme={selectedTheme}
          onSelect={setSelectedTheme}
          isPremium={isPremium}
        />
        <ScrollView style={styles.contentContainer}>
          <ForYouGate
            onPressCTA={() => {
              // Phase B で Premium 移行フロー実装
            }}
          />
        </ScrollView>
      </View>
    );
  }

  // エラー表示
  if (error && !isLoading) {
    return (
      <View style={styles.container}>
        <ThemeTabBar
          selectedTheme={selectedTheme}
          onSelect={setSelectedTheme}
          isPremium={isPremium}
        />
        <ScrollView style={styles.contentContainer}>
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>
              読み込みエラーが発生しました。
            </Text>
            <Pressable
              style={styles.retryButton}
              onPress={() => refetch()}
            >
              <Text style={styles.retryButtonText}>もう一度試す</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  // ローディング表示
  if (isLoading) {
    return (
      <View style={styles.container}>
        <ThemeTabBar
          selectedTheme={selectedTheme}
          onSelect={setSelectedTheme}
          isPremium={isPremium}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.espresso} />
        </View>
      </View>
    );
  }

  // コンテンツ表示
  return (
    <View style={styles.container}>
      <ThemeTabBar
        selectedTheme={selectedTheme}
        onSelect={setSelectedTheme}
        isPremium={isPremium}
      />
      <ScrollView style={styles.contentContainer}>
        {selectedThemeContent ? (
          <CuratedGrid
            items={selectedThemeContent.items}
            theme={selectedThemeContent.theme}
            weekLabel={weekLabel}
            onPressItem={(item: CuratedItem) => {
              // Phase B で詳細画面遷移実装
              console.log('Recipe details:', item);
            }}
            onPressBookmark={(item: CuratedItem) => {
              // Phase B でブックマーク機能実装
              console.log('Bookmark:', item);
            }}
          />
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>
              このテーマのコンテンツが見つかりません。
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  contentContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 13,
    color: colors.espresso,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 4,
    backgroundColor: colors.espresso,
  },
  retryButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.cream,
  },
  emptyContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: colors.walnut,
    textAlign: 'center',
  },
});
