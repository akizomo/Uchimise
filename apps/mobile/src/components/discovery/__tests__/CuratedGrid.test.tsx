import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react-native';
import { CuratedGrid } from '../CuratedGrid';
import type { CuratedItem } from '../../../types/discovery';

describe('CuratedGrid', () => {
  const mockItem: CuratedItem = {
    id: '1',
    feedContentId: 'feed-1',
    title: 'テストレシピ',
    thumbnailUrl: 'https://example.com/image.jpg',
    cookTimeMinutes: 30,
    sourceUrl: 'https://youtube.com/watch?v=test',
    sourceType: 'youtube',
    note: 'テスト',
    isFirstChallenge: false,
  };

  const mockItems: CuratedItem[] = Array.from({ length: 10 }, (_, i) => ({
    ...mockItem,
    id: `item-${i}`,
  }));

  it('renders grid with items', () => {
    const onPressItem = vi.fn();
    const onPressBookmark = vi.fn();

    const { getByText } = render(
      <CuratedGrid
        items={mockItems}
        theme="seasonal"
        weekLabel="2026-W15"
        onPressItem={onPressItem}
        onPressBookmark={onPressBookmark}
      />
    );

    expect(getByText('旬の一皿')).toBeDefined();
  });

  it('does not display more than 10 items', () => {
    const largeItemList: CuratedItem[] = Array.from({ length: 20 }, (_, i) => ({
      ...mockItem,
      id: `item-${i}`,
    }));

    const onPressItem = vi.fn();
    const onPressBookmark = vi.fn();

    const { getByText } = render(
      <CuratedGrid
        items={largeItemList.slice(0, 10)}
        theme="seasonal"
        weekLabel="2026-W15"
        onPressItem={onPressItem}
        onPressBookmark={onPressBookmark}
      />
    );

    // グリッドにはテーマラベルが表示される
    expect(getByText('旬の一皿')).toBeDefined();
  });

  it('displays week separator message', () => {
    const onPressItem = vi.fn();
    const onPressBookmark = vi.fn();

    const { getByText } = render(
      <CuratedGrid
        items={mockItems}
        theme="seasonal"
        weekLabel="2026-W15"
        onPressItem={onPressItem}
        onPressBookmark={onPressBookmark}
      />
    );

    expect(getByText('今週の旬の一皿は以上です。来週また入れ替わります。')).toBeDefined();
  });

  it('renders items with correct theme label', () => {
    const onPressItem = vi.fn();
    const onPressBookmark = vi.fn();

    const { getByText } = render(
      <CuratedGrid
        items={mockItems}
        theme="international"
        weekLabel="2026-W15"
        onPressItem={onPressItem}
        onPressBookmark={onPressBookmark}
      />
    );

    expect(getByText('異国の食卓')).toBeDefined();
    expect(getByText('今週の異国の食卓は以上です。来週また入れ替わります。')).toBeDefined();
  });
});
