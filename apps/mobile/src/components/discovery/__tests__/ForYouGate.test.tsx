import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react-native';
import { ForYouGate } from '../ForYouGate';

describe('ForYouGate', () => {
  it('renders main text and subtext', () => {
    const onPressCTA = vi.fn();
    const { getByText } = render(
      <ForYouGate onPressCTA={onPressCTA} />
    );

    expect(getByText('あなたの好みに合わせて、毎週新しいレシピを探してきます。')).toBeDefined();
    expect(getByText('保存・調理のパターンから、あなたに合いそうなものを選んでいきます。')).toBeDefined();
  });

  it('renders CTA button with correct text', () => {
    const onPressCTA = vi.fn();
    const { getByText } = render(
      <ForYouGate onPressCTA={onPressCTA} />
    );

    expect(getByText('試してみる')).toBeDefined();
  });

  it('calls onPressCTA when button is pressed', () => {
    const onPressCTA = vi.fn();
    const { getByText } = render(
      <ForYouGate onPressCTA={onPressCTA} />
    );

    fireEvent.press(getByText('試してみる'));
    expect(onPressCTA).toHaveBeenCalled();
  });

  it('does not contain exclamation marks', () => {
    const onPressCTA = vi.fn();
    const { getByText } = render(
      <ForYouGate onPressCTA={onPressCTA} />
    );

    const mainText = getByText('あなたの好みに合わせて、毎週新しいレシピを探してきます。');
    expect(mainText.props.children).not.toMatch(/!/);
  });
});
