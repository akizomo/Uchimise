// ============================================================
// Uchimise — Domain Type Definitions
// IA整備 v2.0 · 2026年3月
// ============================================================

// ----------------------------------------------------------
// Shared primitives
// ----------------------------------------------------------
export type UUID = string;
export type ISODateString = string;       // "YYYY-MM-DD"
export type ISOTimestamp = string;        // "YYYY-MM-DDTHH:mm:ssZ"

// ----------------------------------------------------------
// USER DOMAIN
// ----------------------------------------------------------

export interface User {
  id: UUID;
  email: string;
  displayName?: string;
  createdAt: ISOTimestamp;
}

export interface UserPreference {
  id: UUID;
  userId: UUID;
  dietaryRestrictions: string[];    // 'vegan' | 'gluten_free' | 'dairy_free' など
  dislikes: string[];
  skillLevel?: 1 | 2 | 3 | 4 | 5;
  maxCookTimeMinutes?: number;
  discoveryAppetite?: 1 | 2 | 3 | 4 | 5;
}

// ----------------------------------------------------------
// CREATOR DOMAIN
// ----------------------------------------------------------

export type CreatorPlatform = 'youtube' | 'instagram' | 'tiktok';

export interface Creator {
  id: UUID;
  name: string;
  platform: CreatorPlatform;
  platformChannelId: string;
  profileImageUrl?: string;
  genreTags: string[];
  createdAt: ISOTimestamp;
}

export interface UserFollowsCreator {
  userId: UUID;
  creatorId: UUID;
  notificationEnabled: boolean;
  followedAt: ISOTimestamp;
}

// ----------------------------------------------------------
// RECIPE DOMAIN
// ----------------------------------------------------------

export type RecipePhase     = 'phase1' | 'phase2' | 'manual';
export type SourceType      = 'youtube' | 'instagram' | 'tiktok' | 'web';
export type BookmarkStatus  = 'saved' | 'want_to_cook' | 'cooked';

export interface Recipe {
  id: UUID;
  userId: UUID;
  creatorId?: UUID;
  creatorName?: string;           // 非正規化キャッシュ
  title: string;
  sourceUrl: string;
  sourceType: SourceType;
  thumbnailUrl?: string;
  cookTimeMinutes?: number;
  servingSize?: number;
  phase: RecipePhase;
  bookmarkStatus: BookmarkStatus;
  tags: string[];
  moodTags: string[];
  createdAt: ISOTimestamp;
}

// Phase 1 時点では amount/unit が null になる可能性がある
export interface RecipeIngredient {
  id: UUID;
  recipeId: UUID;
  name: string;
  amount?: string;
  unit?: string;
  order: number;
  isOptional: boolean;
}

export type SubstitutionSource = 'ai_generated' | 'manual';

export interface Substitution {
  id: UUID;
  ingredientId: UUID;
  altName: string;
  impactNote?: string;
  source: SubstitutionSource;
}

export interface RecipeStep {
  id: UUID;
  recipeId: UUID;
  order: number;
  text: string;
  durationMinutes?: number;
  tip?: string;
}

// ----------------------------------------------------------
// EXTRACTION JOB
// ----------------------------------------------------------

export type ExtractionJobStatus = 'pending' | 'processing' | 'done' | 'failed';
export type ExtractionPhase     = 'phase1' | 'phase2';
export type ExtractionErrorCode =
  | 'private_post'
  | 'no_caption'
  | 'quota_exceeded'
  | 'llm_error';

export interface ExtractionJob {
  id: UUID;
  recipeId: UUID;
  phase: ExtractionPhase;
  status: ExtractionJobStatus;
  errorCode?: ExtractionErrorCode;
  attempts: number;
  startedAt?: ISOTimestamp;
  completedAt?: ISOTimestamp;
}

// ----------------------------------------------------------
// ORGANIZATION DOMAIN
// ----------------------------------------------------------

export interface Collection {
  id: UUID;
  userId: UUID;
  name: string;
  isAuto: boolean;
  createdAt: ISOTimestamp;
}

export interface CollectionRecipe {
  collectionId: UUID;
  recipeId: UUID;
  addedAt: ISOTimestamp;
}

// ----------------------------------------------------------
// MEAL PLAN DOMAIN
// ----------------------------------------------------------

export type MealSlot = 'breakfast' | 'lunch' | 'dinner';

export interface MealPlan {
  id: UUID;
  userId: UUID;
  weekStartDate: ISODateString;   // "YYYY-MM-DD"（月曜日）
  createdAt: ISOTimestamp;
}

export interface MealPlanEntry {
  id: UUID;
  mealPlanId: UUID;
  recipeId: UUID;
  date: ISODateString;
  mealSlot: MealSlot;
}

export interface ShoppingList {
  id: UUID;
  userId: UUID;
  mealPlanId?: UUID;
  generatedAt: ISOTimestamp;
  note?: string;
}

export type ShoppingCategory =
  | '野菜'
  | '肉・魚'
  | '調味料'
  | '乳製品'
  | '穀物'
  | 'その他';

export interface ShoppingItem {
  id: UUID;
  listId: UUID;
  ingredientName: string;
  amount?: string;
  unit?: string;
  category?: ShoppingCategory;
  isChecked: boolean;
  isManuallyAdded: boolean;
}

// ----------------------------------------------------------
// COOKING DOMAIN
// ----------------------------------------------------------

export interface CookingRecord {
  id: UUID;
  userId: UUID;
  recipeId: UUID;
  cookedAt: ISOTimestamp;
  note?: string;
  photoUrl?: string;
  rating?: 1 | 2 | 3 | 4 | 5;
  wouldMakeAgain?: boolean;
}

export interface CookingSession {
  id: UUID;
  cookingRecordId: UUID;
  currentStepOrder: number;
  startedAt: ISOTimestamp;
  timerState?: {
    stepId: UUID;
    remainMs: number;
  };
}

// ----------------------------------------------------------
// DISCOVERY DOMAIN
// ----------------------------------------------------------

export interface FeedContent {
  id: UUID;
  creatorId?: UUID;
  creatorName?: string;           // 非正規化キャッシュ
  title: string;
  sourceUrl: string;
  sourceType: 'youtube' | 'instagram';
  thumbnailUrl?: string;
  tags: string[];
  // embedding は API 内部用（クライアントには返さない）
  publishedAt: ISOTimestamp;
}

// ----------------------------------------------------------
// GROWTH DOMAIN (v1.5)
// ----------------------------------------------------------

export interface CuisineGenre {
  id: UUID;
  name: string;
  iconName?: string;
}

export interface RecipeGenre {
  recipeId: UUID;
  genreId: UUID;
}

export interface UserSkillStat {
  userId: UUID;
  genreId: UUID;
  cookCount: number;
  lastCookedAt: ISOTimestamp;
}

// ----------------------------------------------------------
// PANTRY DOMAIN (v1.5)
// ----------------------------------------------------------

export interface PantryItem {
  id: UUID;
  userId: UUID;
  name: string;
  amount?: string;
  unit?: string;
  category?: string;
  expiryDate?: ISODateString;
  addedAt: ISOTimestamp;
}

// ----------------------------------------------------------
// API 共通レスポンス型
// ----------------------------------------------------------

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: string;
  code?: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// ----------------------------------------------------------
// レシピ詳細（複合型）
// ----------------------------------------------------------

/** レシピ詳細画面に必要なすべての情報 */
export interface RecipeDetail extends Recipe {
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  substitutionsByIngredientId: Record<UUID, Substitution[]>;
  creator?: Creator;
  latestExtractionJob?: ExtractionJob;
}

// ----------------------------------------------------------
// 後方互換（旧型。新規コードでは使わない）
// ----------------------------------------------------------

/** @deprecated RecipeIngredient を使用すること */
export interface Ingredient {
  name: string;
  amount?: string;
  unit?: string;
  isSubstituted?: boolean;
}

/** @deprecated RecipeStep を使用すること */
export interface Step {
  order: number;
  text: string;
}

/** @deprecated ExtractionJobStatus を使用すること */
export type ExtractionStatus = 'pending' | 'done' | 'failed';
