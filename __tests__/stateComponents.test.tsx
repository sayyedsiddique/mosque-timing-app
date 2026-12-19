import React from 'react';
import { ActivityIndicator, Image, Modal, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MosqueSkeleton,
  OfflineState,
  SuccessModal,
} from '../src/components/states';
import { ThemeContext } from '../src/theme';

jest.mock('../src/store/AppContext', () => ({
  useApp: () => ({
    settings: { language: 'en' },
  }),
}));

const renderWithTheme = async (
  node: React.ReactElement,
  theme: 'dark' | 'light' = 'dark',
) => {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      <ThemeContext.Provider value={theme}>{node}</ThemeContext.Provider>,
    );
  });
  return renderer;
};

describe('Reusable UI state components', () => {
  test('EmptyState renders defaults, illustration, and optional action', async () => {
    const onAction = jest.fn();
    const renderer = await renderWithTheme(
      <EmptyState actionLabel="Increase Search Radius" onAction={onAction} />,
      'dark',
    );
    const texts = renderer.root
      .findAllByType(Text)
      .map(node => node.props.children);
    expect(texts).toContain('No Mosques Found');
    expect(texts).toContain('Increase Search Radius');
    expect(renderer.root.findAllByType(Image)).toHaveLength(1);

    await act(async () => {
      renderer.root
        .findByProps({ accessibilityRole: 'button' })
        .props.onPress();
    });
    expect(onAction).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  test('EmptyState omits button when onAction is not provided', async () => {
    const renderer = await renderWithTheme(
      <EmptyState title="Custom empty" description="Nothing here" />,
      'light',
    );
    expect(
      renderer.root.findAllByProps({ accessibilityRole: 'button' }),
    ).toHaveLength(0);
    await act(async () => renderer.unmount());
  });

  test('ErrorState prevents duplicate retry calls while retrying is in progress', async () => {
    let resolveRetry!: () => void;
    const onRetry = jest.fn(
      () =>
        new Promise<void>(resolve => {
          resolveRetry = resolve;
        }),
    );

    const renderer = await renderWithTheme(
      <ErrorState onRetry={onRetry} />,
      'dark',
    );
    const press = renderer.root.findByProps({
      accessibilityRole: 'button',
    }).props.onPress;

    await act(async () => {
      const p1 = press();
      const p2 = press();
      resolveRetry();
      await Promise.all([p1, p2]);
    });

    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  test('LoadingState supports inline, compact, and overlay variants', async () => {
    const inline = await renderWithTheme(<LoadingState />, 'dark');
    expect(inline.root.findAllByType(Image)).toHaveLength(1);
    expect(inline.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    await act(async () => inline.unmount());

    const compact = await renderWithTheme(
      <LoadingState compact title="Fetching..." />,
      'light',
    );
    expect(compact.root.findAllByType(Image)).toHaveLength(0);
    expect(
      compact.root.findAllByProps({ children: 'Fetching...' }).length,
    ).toBeGreaterThan(0);
    await act(async () => compact.unmount());

    const overlay = await renderWithTheme(
      <LoadingState variant="overlay" />,
      'dark',
    );
    expect(overlay.root.findAllByType(Image)).toHaveLength(1);
    await act(async () => overlay.unmount());
  });

  test('MosqueSkeleton defaults to 3 cards and supports custom count', async () => {
    const defaultSkeleton = await renderWithTheme(<MosqueSkeleton />, 'dark');
    const cardCount = defaultSkeleton.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.style?.borderRadius === 19,
    ).length;
    expect(cardCount).toBe(3);
    await act(async () => defaultSkeleton.unmount());

    const customSkeleton = await renderWithTheme(
      <MosqueSkeleton count={2} />,
      'light',
    );
    const customCount = customSkeleton.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.style?.borderRadius === 19,
    ).length;
    expect(customCount).toBe(2);
    await act(async () => customSkeleton.unmount());
  });

  test('OfflineState supports full and compact banner variants', async () => {
    const onRetry = jest.fn();
    const full = await renderWithTheme(
      <OfflineState onRetry={onRetry} />,
      'dark',
    );
    expect(full.root.findAllByType(Image)).toHaveLength(1);
    const texts = full.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain("You're Offline");
    await act(async () => full.unmount());

    const banner = await renderWithTheme(
      <OfflineState variant="banner" onRetry={onRetry} />,
      'light',
    );
    expect(banner.root.findAllByType(Image)).toHaveLength(0);
    await act(async () => {
      banner.root.findByProps({ accessibilityRole: 'button' }).props.onPress();
    });
    expect(onRetry).toHaveBeenCalledTimes(1);
    await act(async () => banner.unmount());
  });

  test('SuccessModal renders review copy only when requiresReview is true and guards duplicate Done taps', async () => {
    const onDone = jest.fn();
    const standard = await renderWithTheme(
      <SuccessModal visible onDone={onDone} />,
      'dark',
    );
    const modalProps = standard.root.findByType(Modal).props;
    expect(modalProps.visible).toBe(true);
    const standardTexts = standard.root
      .findAllByType(Text)
      .map(node => node.props.children);
    expect(standardTexts).toContain(
      'JazakAllah Khair! The namaz timings for this mosque have been submitted.',
    );

    const press = standard.root.findByProps({
      accessibilityRole: 'button',
    }).props.onPress;
    await act(async () => {
      press();
      press();
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    await act(async () => standard.unmount());

    const review = await renderWithTheme(
      <SuccessModal visible requiresReview onDone={jest.fn()} />,
      'light',
    );
    const reviewTexts = review.root
      .findAllByType(Text)
      .map(node => node.props.children);
    expect(reviewTexts).toContain(
      'JazakAllah Khair! The namaz timings for this mosque have been submitted and are now under review.',
    );
    await act(async () => review.unmount());
  });
});
