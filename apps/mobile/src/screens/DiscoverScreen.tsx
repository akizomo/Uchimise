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
import { useRouter } from 'expo-router';

import { colors, spacing, textStyle } from '@uchimise/tokens';
import { useTheme } from '@uchimise/ui';

import type { ThemeKey, CuratedItem } from '../types/discovery';
import { useDiscovery } from '../hooks/useDiscovery';
import { useAuth } from '../hooks/useAuth';
import { ThemeTabBar } from '../components/discovery/ThemeTabBar';
import { CuratedGrid } from '../components/discovery/CuratedGrid';
import { ForYouGate } from '../components/discovery/ForYouGate';

function SearchBar() {
  return (
    <Pressable
      style={styles.searchBar}
      onPress={() => { /* TODO: 全画面検索へ遷移 */ }}
      accessibilityRole="search"
      accessibilityLabel="レシピ・食材・気分で探す"
    >
      <Text style={styles.searchPlaceholder}>レシピ・食材・気分で探す</Text>
    </Pressable>
  );
}

export function DiscoverScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { session } = useAuth();
  const [selectedTheme, setSelectedTheme] = useState<ThemeKey | 'for_you'>('seasonal');
  const { themes, weekLabel, isLoading, error, refetch } = useDiscovery();

  const isPremium = session?.user?.user_metadata?.trial_started_at != null;

  function handlePressItem(item: CuratedItem) {
    router.push(`/feed/${item.feedContentId}`);
  }

  function handlePressBookmark(item: CuratedItem) {
    router.push(`/(modal)/extract?url=${encodeURIComponent(item.sourceUrl)}`);
  }

  function handleForYouCTA() {
    router.push('/(onboarding)/premium');
  }

  const header = (
    <>
      <SearchBar />
      <ThemeTabBar
        selectedTheme={selectedTheme}
        onSelect={setSelectedTheme}
        isPremium={isPremium}
      />
    </>
  );

  if (selectedTheme === 'for_you') {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.bgPage }]}>
        {header}
        <ScrollView style={styles.content}>
          <ForYouGate onPressCTA={handleForYouCTA} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.bgPage }]}>
        {header}
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.espresso} />
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.bgPage }]}>
        {header}
        <ScrollView style={styles.content}>
          <View style={styles.stateContainer}>
            <Text style={[textStyle.bodySm, styles.errorText]}>
              読み込めませんでした。接続を確認して、もう一度試してみてください。
            </Text>
            <Pressable style={styles.retryButton} onPress={() => refetch()}>
              <Text style={styles.retryButtonText}>もう一度試す</Text>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const selectedThemeContent = themes.find(t => t.theme === selectedTheme);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bgPage }]}>
      {header}
      <ScrollView style={styles.content}>
        {selectedThemeContent ? (
          <CuratedGrid
            items={selectedThemeContent.items}
            theme={selectedThemeContent.theme}
            weekLabel={weekLabel}
            onPressItem={handlePressItem}
            onPressBookmark={handlePressBookmark}
          />
        ) : (
          <View style={styles.stateContainer}>
            <Text style={[textStyle.bodySm, { color: colors.walnut, textAlign: 'center' }]}>
              このテーマのコンテンツが見つかりません。
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchBar: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    height: 36,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: colors.honey,
    backgroundColor: colors.cream,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  searchPlaceholder: {
    ...textStyle.bodySm,
    color: colors.mist,
  },
  content: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stateContainer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  errorText: {
    color: colors.walnut,
    textAlign: 'center',
    marginBottom: spacing.md,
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
});
