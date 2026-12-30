import { queryClient } from '../src/config/queryClient';
import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { loadSettings, saveSettings } from '../src/services/storageService';
import { AppProvider } from '../src/store/AppContext';
import { useAppTheme } from '../src/theme';

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
}));

function ThemeLabel() {
  const { mode } = useAppTheme();
  return <Text testID="active-theme">{mode}</Text>;
}

afterEach(() => queryClient.clear());

test('defaults older settings to dark and restores a light selection', async () => {
  const oldSettings = {
    language: 'en' as const,
    radiusKm: 3,
    notificationsEnabled: false,
  };
  await saveSettings(oldSettings);

  let renderer!: ReactTestRenderer;
  const renderProfile = async () => {
    await act(async () => {
      renderer = create(
        <AppProvider launchComplete={false}>
          <ThemeLabel />
          <ProfileScreen onOpenSettings={jest.fn()} />
        </AppProvider>,
      );
    });
  };
  const mode = () =>
    renderer.root
      .findAllByType(Text)
      .find(node => node.props.testID === 'active-theme')?.props.children;

  await renderProfile();
  expect(mode()).toBe('dark');
  expect(await loadSettings()).toEqual({ ...oldSettings, themeMode: 'dark' });

  const lightOption = renderer.root.findAll(
    node =>
      node.props.accessibilityLabel === 'Light' &&
      typeof node.props.onPress === 'function',
  )[0];
  await act(async () => lightOption!.props.onPress());
  expect(mode()).toBe('light');
  expect(await loadSettings()).toEqual({ ...oldSettings, themeMode: 'light' });

  await act(async () => renderer.unmount());
  await renderProfile();
  expect(mode()).toBe('light');
  await act(async () => renderer.unmount());
});
