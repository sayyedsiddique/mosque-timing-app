import React from 'react';
import { FlatList, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { OnboardingScreen } from '../src/screens/OnboardingScreen';
import {
  ONBOARDING_KEY,
  getOnboardingStatus,
  isOnboardingCompleted,
  setOnboardingCompleted,
} from '../src/services/onboardingService';
import { ThemeContext } from '../src/theme';

let mockLanguage: 'en' | 'hi' | 'ur' = 'en';

jest.mock('../src/store/AppContext', () => ({
  useApp: () => ({
    settings: { language: mockLanguage },
  }),
}));

const renderOnboarding = async (
  onComplete = jest.fn(),
  theme: 'dark' | 'light' = 'dark',
) => {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      <ThemeContext.Provider value={theme}>
        <OnboardingScreen onComplete={onComplete} />
      </ThemeContext.Provider>,
    );
  });
  return { renderer, onComplete };
};

beforeEach(async () => {
  jest.clearAllMocks();
  mockLanguage = 'en';
  await AsyncStorage.clear();
});

describe('onboardingService persistence', () => {
  test('returns incomplete on first launch and complete after persisting', async () => {
    expect(await getOnboardingStatus()).toEqual({
      completed: false,
      error: false,
    });
    expect(await isOnboardingCompleted()).toBe(false);

    await setOnboardingCompleted();
    expect(await AsyncStorage.getItem(ONBOARDING_KEY)).toBe('true');
    expect(await getOnboardingStatus()).toEqual({
      completed: true,
      error: false,
    });
  });

  test('handles read errors gracefully and surfaces write errors', async () => {
    jest
      .spyOn(AsyncStorage, 'getItem')
      .mockRejectedValueOnce(new Error('disk error'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await getOnboardingStatus()).toEqual({
      completed: false,
      error: true,
    });
    warn.mockRestore();

    jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('write error'));
    await expect(setOnboardingCompleted()).rejects.toThrow('write error');
  });
});

describe('OnboardingScreen flow', () => {
  test('advances through all three slides and completes on Get Started', async () => {
    jest.useFakeTimers();
    const { renderer, onComplete } = await renderOnboarding();
    const primary = () =>
      renderer.root
        .findAllByProps({ testID: 'onboarding-primary' })
        .find(node => typeof node.props.accessibilityLabel === 'string')!;

    expect(primary().props.accessibilityLabel).toBe('Next');

    const list = renderer.root.findByType(FlatList);
    list.instance.scrollToIndex = jest.fn();

    await act(async () => {
      primary().props.onPress();
      jest.advanceTimersByTime(350);
    });
    expect(list.instance.scrollToIndex).toHaveBeenCalledWith({
      index: 1,
      animated: true,
    });
    expect(primary().props.accessibilityLabel).toBe('Next');

    await act(async () => {
      primary().props.onPress();
      jest.advanceTimersByTime(350);
    });
    expect(list.instance.scrollToIndex).toHaveBeenCalledWith({
      index: 2,
      animated: true,
    });
    expect(primary().props.accessibilityLabel).toBe('Get Started');

    await act(async () => {
      await primary().props.onPress();
    });
    expect(await AsyncStorage.getItem(ONBOARDING_KEY)).toBe('true');
    expect(onComplete).toHaveBeenCalledTimes(1);

    await act(async () => renderer.unmount());
    jest.useRealTimers();
  });

  test('Skip persists completion and completes onboarding immediately', async () => {
    const { renderer, onComplete } = await renderOnboarding(jest.fn(), 'light');
    const skip = renderer.root.findByProps({ testID: 'onboarding-skip' });

    await act(async () => {
      await skip.props.onPress();
    });
    expect(await AsyncStorage.getItem(ONBOARDING_KEY)).toBe('true');
    expect(onComplete).toHaveBeenCalledTimes(1);

    await act(async () => renderer.unmount());
  });

  test('shows error and does not complete when AsyncStorage write fails', async () => {
    jest
      .spyOn(AsyncStorage, 'setItem')
      .mockRejectedValueOnce(new Error('storage full'));
    const { renderer, onComplete } = await renderOnboarding();
    const skip = renderer.root.findByProps({ testID: 'onboarding-skip' });

    await act(async () => {
      await skip.props.onPress();
    });
    expect(onComplete).not.toHaveBeenCalled();
    const alerts = renderer.root.findAllByProps({ accessibilityRole: 'alert' });
    expect(alerts.length).toBeGreaterThan(0);

    await act(async () => renderer.unmount());
  });

  test('renders Hindi and Urdu translations cleanly', async () => {
    mockLanguage = 'hi';
    const hi = await renderOnboarding();
    expect(
      hi.renderer.root
        .findAllByType(Text)
        .map(node => node.props.children)
        .includes('छोड़ें'),
    ).toBe(true);
    await act(async () => hi.renderer.unmount());

    mockLanguage = 'ur';
    const ur = await renderOnboarding();
    expect(
      ur.renderer.root
        .findAllByType(Text)
        .map(node => node.props.children)
        .includes('چھوڑیں'),
    ).toBe(true);
    await act(async () => ur.renderer.unmount());
  });
});
