import React, { useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fontFamily, fontSize, radius, spacing, textStyle } from '@uchimise/tokens';
import { AppBar, useTheme } from '@uchimise/ui';
import { useRouter } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';

import {
  getCurrentMealSlot,
  getWeekStart,
  toDateString,
  useMealPlans,
} from '../../src/hooks/useMealPlans';
import { useAddToMeal } from '../../src/hooks/useAddToMeal';
import { useRecipes } from '../../src/hooks/useRecipes';
import { useCookingRecords } from '../../src/hooks/useCookingRecords';
import { usePlanSuggestion, SUGGESTION_COPY } from '../../src/hooks/usePlanSuggestion';
import { ShoppingList } from '../../src/components/plan/ShoppingList';
import { useRealtimePhase2WithInvalidation } from '../../src/hooks/useRealtimePhase2';
import { useAuth } from '../../src/hooks/useAuth';
import { PlanSkeleton } from '../../src/components/common';

// ─── Constants ───────────────────────────────────────────────────────────────

const SEGMENT_OPTIONS = ['レシピ', '買い出し'] as const;
type SegmentOption = (typeof SEGMENT_OPTIONS)[number];

type ShoppingScope = 'today' | 'week';

// ─── TodayRegisteredCard ──────────────────────────────────────────────────────

interface TodayRegisteredCardProps {
  title: string;
  thumbnailUrl: string | null;
  cookTimeMinutes: number | null;
  collectionName?: string;
  onCook: () => void;
}

function TodayRegisteredCard({
  title,
  thumbnailUrl,
  cookTimeMinutes,
  onCook,
}: TodayRegisteredCardProps) {
  return (
    <Pressable style={styles.todayRegistered} onPress={onCook}>
      {thumbnailUrl ? (
        <Image source={{ uri: thumbnailUrl }} style={styles.todayThumb} />
      ) : (
        <View style={[styles.todayThumb, styles.todayThumbPlaceholder]} />
      )}
      <View style={styles.todayInfo}>
        <Text style={styles.todayName} numberOfLines={2}>{title}</Text>
        {cookTimeMinutes != null && (
          <Text style={styles.todayMeta}>{cookTimeMinutes}分</Text>
        )}
      </View>
      <View style={styles.todayCta}>
        <Text style={styles.todayCtaText}>調理する</Text>
      </View>
    </Pressable>
  );
}

// ─── SuggestionCard ───────────────────────────────────────────────────────────

interface SuggestionCardProps {
  copy: string;
  title: string;
  thumbnailUrl: string | null;
  cookTimeMinutes: number | null;
  onAdd: () => void;
  onSkip: () => void;
}

function SuggestionCard({
  copy,
  title,
  thumbnailUrl,
  cookTimeMinutes,
  onAdd,
  onSkip,
}: SuggestionCardProps) {
  const theme = useTheme();
  return (
    <View style={[styles.suggestionCard, { backgroundColor: theme.bgSurface, borderColor: theme.border }]}>
      <Text style={[styles.suggestionCopy, { color: theme.textSecondary }]}>{copy}</Text>
      <View style={styles.suggestionRow}>
        {thumbnailUrl ? (
          <Image source={{ uri: thumbnailUrl }} style={styles.suggestionThumb} />
        ) : (
          <View style={[styles.suggestionThumb, styles.thumbPlaceholder, { borderColor: theme.border }]} />
        )}
        <View style={styles.suggestionInfo}>
          <Text style={[styles.suggestionName, { color: theme.textPrimary }]} numberOfLines={2}>
            {title}
          </Text>
          {cookTimeMinutes != null && (
            <Text style={[styles.suggestionMeta, { color: theme.textTertiary }]}>
              {cookTimeMinutes}分
            </Text>
          )}
        </View>
      </View>
      <View style={styles.suggestionActions}>
        <Pressable style={styles.suggestionCta} onPress={onAdd}>
          <Text style={styles.suggestionCtaText}>献立に入れる</Text>
        </Pressable>
        <Pressable onPress={onSkip}>
          <Text style={[styles.suggestionSkip, { color: theme.textTertiary }]}>他のレシピをみる</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ─── SectionHeader ────────────────────────────────────────────────────────────

interface SectionHeaderProps {
  title: string;
  onMore?: () => void;
}

function SectionHeader({ title, onMore }: SectionHeaderProps) {
  const theme = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: theme.textPrimary }]}>{title}</Text>
      {onMore && (
        <Pressable onPress={onMore}>
          <Text style={[styles.sectionMore, { color: theme.textTertiary }]}>もっと見る</Text>
        </Pressable>
      )}
    </View>
  );
}

// ─── HorizontalRecipeCard ─────────────────────────────────────────────────────

interface HorizontalRecipeCardProps {
  id: string;
  title: string;
  thumbnailUrl: string | null;
  cookTimeMinutes: number | null;
  onPress: () => void;
  onAdd: () => void;
}

function HorizontalRecipeCard({
  title,
  thumbnailUrl,
  cookTimeMinutes,
  onPress,
  onAdd,
}: HorizontalRecipeCardProps) {
  const theme = useTheme();
  return (
    <Pressable style={styles.hCard} onPress={onPress}>
      <View style={[styles.hCardThumbWrap, { borderColor: theme.border }]}>
        {thumbnailUrl ? (
          <Image source={{ uri: thumbnailUrl }} style={styles.hCardThumb} />
        ) : (
          <View style={[styles.hCardThumb, { backgroundColor: theme.bgSurface }]} />
        )}
        <Pressable style={styles.hCardAddBadge} onPress={onAdd} hitSlop={8}>
          <Text style={styles.hCardAddText}>献立に入れる</Text>
        </Pressable>
      </View>
      <Text style={[styles.hCardName, { color: theme.textPrimary }]} numberOfLines={2}>
        {title}
      </Text>
      {cookTimeMinutes != null && (
        <Text style={[styles.hCardTime, { color: theme.textTertiary }]}>{cookTimeMinutes}分</Text>
      )}
    </Pressable>
  );
}

// ─── ShelfLink ────────────────────────────────────────────────────────────────

function ShelfLink({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      style={[styles.shelfLink, { borderColor: theme.border }]}
      onPress={onPress}
    >
      <Text style={[styles.shelfLinkLabel, { color: theme.textSecondary }]}>棚をみる</Text>
      <Text style={[styles.shelfLinkArrow, { color: theme.textTertiary }]}>→</Text>
    </Pressable>
  );
}

// ─── ShoppingScopeChips ───────────────────────────────────────────────────────

interface ShoppingScopeChipsProps {
  value: ShoppingScope;
  onChange: (v: ShoppingScope) => void;
}

function ShoppingScopeChips({ value, onChange }: ShoppingScopeChipsProps) {
  const theme = useTheme();
  return (
    <View style={styles.scopeRow}>
      {(['today', 'week'] as ShoppingScope[]).map((scope) => {
        const active = value === scope;
        const label = scope === 'today' ? '今日' : '今週';
        return (
          <Pressable
            key={scope}
            style={[
              styles.scopeChip,
              { borderColor: active ? colors.espresso : theme.border },
              active && { backgroundColor: colors.espresso },
            ]}
            onPress={() => onChange(scope)}
          >
            <Text
              style={[
                styles.scopeChipText,
                { color: active ? colors.cream : theme.textSecondary },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── PlanScreen ───────────────────────────────────────────────────────────────

export default function PlanScreen() {
  const theme = useTheme();
  const router = useRouter();

  const [segment, setSegment] = useState<SegmentOption>('レシピ');
  const [shoppingScope, setShoppingScope] = useState<ShoppingScope>('today');

  const { session } = useAuth();
  const weekStart = getWeekStart();
  const today = toDateString();

  const {
    data: mealPlans,
    isLoading,
    isRefetching,
    refetch,
  } = useMealPlans(weekStart);

  const { data: suggestion } = usePlanSuggestion();
  const { data: recipes } = useRecipes();
  const { data: cookingRecords } = useCookingRecords();

  useRealtimePhase2WithInvalidation(session?.user.id ?? null);

  const { mutate: addToMeal } = useAddToMeal();

  // 今日の献立
  const todayPlans = (mealPlans ?? []).filter((p) => p.planned_date === today);
  const todayFirstPlan = todayPlans[0] ?? null;

  // 買い出し材料（スコープ別）
  const shoppingIngredients =
    shoppingScope === 'today'
      ? (mealPlans ?? [])
          .filter((p) => p.planned_date === today)
          .flatMap((p) => p.recipes.ingredients)
      : (mealPlans ?? []).flatMap((p) => p.recipes.ingredients);

  // また作りたい — 調理記録から一意レシピを recent order で取得
  const mataTabRecipes = (() => {
    if (!cookingRecords?.length) return [];
    const seen = new Set<string>();
    return cookingRecords
      .filter((r) => r.recipes)
      .filter((r) => {
        if (seen.has(r.recipe_id)) return false;
        seen.add(r.recipe_id);
        return true;
      })
      .slice(0, 8)
      .map((r) => ({
        id: r.recipe_id,
        title: r.recipes!.title,
        thumbnail_url: r.recipes!.thumbnail_url,
        cook_time_minutes: null as number | null,
      }));
  })();

  // 最近棚に入れた
  const recentRecipes = (recipes ?? []).slice(0, 8);

  function handleAddToMeal(recipeId: string) {
    addToMeal({
      recipeId,
      plannedDate: today,
      mealSlot: getCurrentMealSlot(),
    });
  }

  // おすすめカードの scroll ref（"他のレシピをみる" でスクロール）
  const scrollRef = React.useRef<ScrollView>(null);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.bgPage }]}>
      <AppBar
        title="献立"
        variant="large"
        trailingIcons={[{
          icon: <CalendarDays size={22} color={theme.textSecondary} />,
          accessibilityLabel: '週間プランを見る',
          onPress: () => router.push(`/plan/${weekStart}`),
        }]}
      />

      {/* セグメント */}
      <View style={styles.segmentWrapper}>
        <View style={[styles.segment, { borderColor: theme.border }]}>
          {SEGMENT_OPTIONS.map((opt) => (
            <Pressable
              key={opt}
              style={[
                styles.segItem,
                segment === opt && styles.segItemActive,
              ]}
              onPress={() => setSegment(opt)}
            >
              <Text
                style={[
                  styles.segItemText,
                  { color: segment === opt ? colors.cream : theme.textSecondary },
                ]}
              >
                {opt}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {segment === 'レシピ' ? (
        isLoading ? (
          <PlanSkeleton />
        ) : (
          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={refetch}
                tintColor={colors.ochre}
              />
            }
          >
            {/* ── 今日 ────────────────────────────── */}
            <View>
              <SectionHeader title="今日" />
              {todayFirstPlan ? (
                <TodayRegisteredCard
                  title={todayFirstPlan.recipes.title}
                  thumbnailUrl={todayFirstPlan.recipes.thumbnail_url}
                  cookTimeMinutes={todayFirstPlan.recipes.cook_time_minutes}
                  onCook={() => router.push(`/cooking/${todayFirstPlan.recipe_id}`)}
                />
              ) : suggestion ? (
                <SuggestionCard
                  copy={SUGGESTION_COPY[suggestion.copyType]}
                  title={suggestion.recipe.title}
                  thumbnailUrl={suggestion.recipe.thumbnail_url}
                  cookTimeMinutes={suggestion.recipe.cook_time_minutes}
                  onAdd={() => handleAddToMeal(suggestion.recipe.id)}
                  onSkip={() =>
                    scrollRef.current?.scrollTo({ y: 300, animated: true })
                  }
                />
              ) : null}
            </View>

            {/* ── また作りたい ─────────────────────── */}
            {mataTabRecipes.length > 0 && (
              <View>
                <SectionHeader
                  title="また作りたい"
                  onMore={() => router.push('/me')}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hScrollContent}
                >
                  {mataTabRecipes.map((r) => (
                    <HorizontalRecipeCard
                      key={r.id}
                      id={r.id}
                      title={r.title}
                      thumbnailUrl={r.thumbnail_url}
                      cookTimeMinutes={r.cook_time_minutes}
                      onPress={() => router.push(`/recipe/${r.id}`)}
                      onAdd={() => handleAddToMeal(r.id)}
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {/* ── 最近棚に入れた ───────────────────── */}
            {recentRecipes.length > 0 && (
              <View>
                <SectionHeader
                  title="最近棚に入れた"
                  onMore={() => router.push('/(tabs)/collections')}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.hScrollContent}
                >
                  {recentRecipes.map((r) => (
                    <HorizontalRecipeCard
                      key={r.id}
                      id={r.id}
                      title={r.title}
                      thumbnailUrl={r.thumbnail_url}
                      cookTimeMinutes={r.cook_time_minutes}
                      onPress={() => router.push(`/recipe/${r.id}`)}
                      onAdd={() => handleAddToMeal(r.id)}
                    />
                  ))}
                </ScrollView>
              </View>
            )}

            {/* ── 棚をみる ─────────────────────────── */}
            <ShelfLink onPress={() => router.push('/(tabs)/collections')} />
          </ScrollView>
        )
      ) : (
        /* ── 買い出しタブ ─────────────────────── */
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.ochre}
            />
          }
        >
          <ShoppingScopeChips value={shoppingScope} onChange={setShoppingScope} />
          <ShoppingList ingredients={shoppingIngredients} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },

  // セグメント
  segmentWrapper: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
  },
  segment: {
    flexDirection: 'row',
    borderWidth: 0.5,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  segItem: {
    flex: 1,
    paddingVertical: spacing.xs + 1,
    alignItems: 'center',
  },
  segItemActive: {
    backgroundColor: colors.espresso,
  },
  segItemText: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '500',
  },

  // スクロール
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl * 2,
    gap: spacing.xl,
    flexGrow: 1,
  },

  // セクションヘッダー
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  sectionTitle: {
    ...textStyle.titleSm,
  },
  sectionMore: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
  },

  // 今日 — 献立あり
  todayRegistered: {
    backgroundColor: colors.espresso,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  todayThumb: {
    width: 60,
    height: 60,
    borderRadius: radius.sm,
    flexShrink: 0,
  },
  todayThumbPlaceholder: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  todayInfo: { flex: 1 },
  todayName: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '600',
    color: colors.cream,
    marginBottom: 3,
  },
  todayMeta: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    color: colors.honey,
    opacity: 0.8,
  },
  todayCta: {
    backgroundColor: colors.ochre,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: 20,
  },
  todayCtaText: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    fontWeight: '600',
    color: colors.cream,
  },

  // 今日 — サジェスト
  suggestionCard: {
    borderWidth: 0.5,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  suggestionCopy: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '500',
    lineHeight: fontSize.sm * 1.5,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  suggestionThumb: {
    width: 72,
    height: 72,
    borderRadius: radius.sm,
    flexShrink: 0,
  },
  thumbPlaceholder: {
    borderWidth: 0.5,
    backgroundColor: 'transparent',
  },
  suggestionInfo: { flex: 1 },
  suggestionName: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.md,
    fontWeight: '700',
    lineHeight: fontSize.md * 1.3,
    marginBottom: 4,
  },
  suggestionMeta: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
  },
  suggestionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  suggestionCta: {
    flex: 1,
    backgroundColor: colors.espresso,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  suggestionCtaText: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '600',
    color: colors.cream,
  },
  suggestionSkip: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    paddingVertical: spacing.sm,
  },

  // 横スクロールカード
  hScrollContent: {
    paddingRight: spacing.xl,
    gap: spacing.sm,
  },
  hCard: {
    width: 136,
  },
  hCardThumbWrap: {
    width: 136,
    height: 102,
    borderRadius: radius.sm,
    borderWidth: 0.5,
    overflow: 'hidden',
    marginBottom: spacing.xs,
    position: 'relative',
  },
  hCardThumb: {
    width: '100%',
    height: '100%',
  },
  hCardAddBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(42,22,0,0.65)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  hCardAddText: {
    fontFamily: fontFamily.body,
    fontSize: 10,
    fontWeight: '500',
    color: colors.cream,
  },
  hCardName: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '600',
    lineHeight: fontSize.sm * 1.3,
    marginBottom: 2,
  },
  hCardTime: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
  },

  // 棚をみる
  shelfLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 0.5,
    borderRadius: radius.sm,
  },
  shelfLinkLabel: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
    fontWeight: '500',
  },
  shelfLinkArrow: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.sm,
  },

  // 買い出しスコープチップ
  scopeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  scopeChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 0.5,
  },
  scopeChipText: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.xs,
    fontWeight: '500',
  },
});
