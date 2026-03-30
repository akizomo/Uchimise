import React from 'react';
import {
  StyleSheet,
  FlatList,
  View,
  Text,
} from 'react-native';
import { colors, spacing } from '@uchimise/tokens';
import type { CuratedItem, ThemeKey } from '../../types/discovery';
import { CuratedCard } from './CuratedCard';

interface CuratedGridProps {
  items: CuratedItem[];
  theme: ThemeKey;
  weekLabel: string;
  onPressItem: (item: CuratedItem) => void;
  onPressBookmark: (item: CuratedItem) => void;
}

const THEME_LABELS: Record<ThemeKey, string> = {
  seasonal: '旬の一皿',
  international: '異国の食卓',
  technique: '今月の一手',
  special: '誰かのための一品',
};

export function CuratedGrid({
  items,
  theme,
  weekLabel,
  onPressItem,
  onPressBookmark,
}: CuratedGridProps): JSX.Element {
  const themeLabel = THEME_LABELS[theme];

  const renderHeader = (): JSX.Element => (
    <View style={styles.headerContainer}>
      <Text style={styles.themeLabel}>{themeLabel}</Text>
      <View style={styles.weekBadge}>
        <Text style={styles.weekText}>今週</Text>
      </View>
    </View>
  );

  const renderFooter = (): JSX.Element => (
    <View style={styles.footerContainer}>
      <Text style={styles.footerText}>
        今週の{themeLabel}は以上です。来週また入れ替わります。
      </Text>
    </View>
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(item, index) => `${item.id}-${index}`}
      numColumns={2}
      scrollEnabled={false}
      columnWrapperStyle={styles.columnWrapper}
      contentContainerStyle={styles.contentContainer}
      ListHeaderComponent={renderHeader}
      ListFooterComponent={renderFooter}
      renderItem={({ item }) => (
        <CuratedCard
          item={item}
          onPress={() => onPressItem(item)}
          onPressBookmark={() => onPressBookmark(item)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  contentContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  columnWrapper: {
    gap: 6,
    marginBottom: 6,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.espresso,
  },
  weekBadge: {
    backgroundColor: colors.ochre,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 4,
  },
  weekText: {
    fontSize: 8,
    fontWeight: '600',
    color: colors.cream,
  },
  footerContainer: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 11,
    color: colors.walnut,
    textAlign: 'center',
  },
});
