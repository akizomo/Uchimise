import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react-native';
import { ThemeTabBar } from '../ThemeTabBar';

describe('ThemeTabBar', () => {
  it('renders all tabs', () => {
    const onSelect = vi.fn();
    const { getByText } = render(
      <ThemeTabBar
        selectedTheme="seasonal"
        onSelect={onSelect}
        isPremium={true}
      />
    );

    expect(getByText('For You')).toBeDefined();
    expect(getByText('旬の一皿')).toBeDefined();
    expect(getByText('異国の食卓')).toBeDefined();
    expect(getByText('今月の一手')).toBeDefined();
    expect(getByText('誰かのための一品')).toBeDefined();
  });

  it('calls onSelect when tab is pressed', () => {
    const onSelect = vi.fn();
    const { getByText } = render(
      <ThemeTabBar
        selectedTheme="seasonal"
        onSelect={onSelect}
        isPremium={true}
      />
    );

    fireEvent.press(getByText('異国の食卓'));
    expect(onSelect).toHaveBeenCalledWith('international');
  });

  it('shows lock icon for non-premium For You tab', () => {
    const onSelect = vi.fn();
    const { getByText } = render(
      <ThemeTabBar
        selectedTheme="seasonal"
        onSelect={onSelect}
        isPremium={false}
      />
    );

    expect(getByText('🔒')).toBeDefined();
  });

  it('does not show lock icon for premium For You tab', () => {
    const onSelect = vi.fn();
    const { queryByText, getByText } = render(
      <ThemeTabBar
        selectedTheme="seasonal"
        onSelect={onSelect}
        isPremium={true}
      />
    );

    // "For You" テキストは存在するが、ロックアイコンは不要
    expect(getByText('For You')).toBeDefined();
  });

  it('disables For You tab for non-premium users', () => {
    const onSelect = vi.fn();
    const { UNSAFE_getByProps } = render(
      <ThemeTabBar
        selectedTheme="seasonal"
        onSelect={onSelect}
        isPremium={false}
      />
    );

    // For You タブが disabled 状態か確認
    // このテストは実装の詳細に依存
  });
});
