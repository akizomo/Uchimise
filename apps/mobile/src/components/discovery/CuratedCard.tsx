import React from 'react';
import {
  StyleSheet,
  View,
  Pressable,
  Image,
  Text,
  useWindowDimensions,
} from 'react-native';
import { colors, spacing, radius } from '@uchimise/tokens';
import type { CuratedItem } from '../../types/discovery';

interface CuratedCardProps {
  item: CuratedItem;
  onPress: () => void;
  onPressBookmark: () => void;
}

export function CuratedCard({
  item,
  onPress,
  onPressBookmark,
}: CuratedCardProps): JSX.Element {
  const { width: screenWidth } = useWindowDimensions();
  const cardSize = (screenWidth - 10 * 2 - 6) / 2;

  return (
    <Pressable
      style={[styles.container, { width: cardSize, height: cardSize }]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={`${item.title} をレシピ詳細で開く`}
    >
      {/* 写真 */}
      {item.thumbnailUrl ? (
        <Image
          source={{ uri: item.thumbnailUrl }}
          style={StyleSheet.absoluteFill}
          onError={() => {
            // フォールバック：背景色をセット
          }}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.honey }]} />
      )}

      {/* 「✦ 初挑戦」バッジ（左上）*/}
      {item.isFirstChallenge && (
        <View style={styles.firstChallengeTag}>
          <Text style={styles.firstChallengeText}>✦ 初挑戦</Text>
        </View>
      )}

      {/* ブックマークボタン（右上）*/}
      <Pressable
        style={styles.bookmarkButton}
        onPress={onPressBookmark}
        accessibilityRole="button"
        accessibilityHint="このレシピをブックマーク"
      >
        <View style={styles.bookmarkIconBg}>
          <Text style={styles.bookmarkIcon}>♡</Text>
        </View>
      </Pressable>

      {/* テキストエリア（下部） */}
      <View style={styles.textContainer}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        {item.cookTimeMinutes && (
          <Text style={styles.cookTime}>
            {item.cookTimeMinutes}分
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.ivory,
    borderRadius: radius.sm,
    borderWidth: 0.5,
    borderColor: colors.honey,
    overflow: 'hidden',
  },
  firstChallengeTag: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    backgroundColor: colors.ochre,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 4,
    zIndex: 1,
  },
  firstChallengeText: {
    fontSize: 8,
    fontWeight: '600',
    color: colors.cream,
  },
  bookmarkButton: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 26,
    height: 26,
    zIndex: 1,
  },
  bookmarkIconBg: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(42, 22, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bookmarkIcon: {
    fontSize: 14,
    color: colors.cream,
  },
  textContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: 'rgba(42, 22, 0, 0.8)',
  },
  title: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.cream,
    marginBottom: 2,
  },
  cookTime: {
    fontSize: 9,
    color: colors.honey,
  },
});
