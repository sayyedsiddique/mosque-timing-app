import { queryClient } from '../src/config/queryClient';
import React from 'react';
import { AppState, Linking, Switch, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import notifee, { AuthorizationStatus } from '@notifee/react-native';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { loadSettings, saveSettings } from '../src/services/storageService';
import { AppProvider } from '../src/store/AppContext';

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
}));

afterEach(() => queryClient.clear());

test('asks for permission with an empty mosque list and shows the saved toggle state', async () => {
  AppState.currentState = 'active';
  await saveSettings({
    language: 'en',
    radiusKm: 1,
    notificationsEnabled: true,
  });
  const native = jest.mocked(notifee);
  const status = (authorizationStatus: AuthorizationStatus) =>
    ({ authorizationStatus } as Awaited<
      ReturnType<typeof notifee.getNotificationSettings>
    >);
  native.getNotificationSettings.mockResolvedValue(
    status(AuthorizationStatus.NOT_DETERMINED),
  );
  native.requestPermission.mockImplementation(async () => {
    const allowed = status(AuthorizationStatus.AUTHORIZED);
    native.getNotificationSettings.mockResolvedValue(allowed);
    return allowed;
  });
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      <AppProvider>
        <ProfileScreen />
      </AppProvider>,
    );
  });
  const labels = () =>
    renderer.root.findAllByType(Text).map(node => node.props.children);

  expect(native.requestPermission).toHaveBeenCalledTimes(1);
  expect(native.createTriggerNotification).not.toHaveBeenCalled();
  expect(labels()).toEqual(expect.arrayContaining(['On in app', 'Allowed']));

  await act(async () => {
    renderer.root.findByType(Switch).props.onValueChange(false);
  });
  expect(labels()).toEqual(expect.arrayContaining(['Off in app', 'Allowed']));
  expect(await loadSettings()).toMatchObject({ notificationsEnabled: false });
  const [settingsButton] = renderer.root.findAll(
    node =>
      node.props.accessibilityLabel === 'Open notification settings' &&
      typeof node.props.onPress === 'function',
  );
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  await act(async () => {
    await settingsButton!.props.onPress();
  });
  expect(openSettings).toHaveBeenCalledTimes(1);
  openSettings.mockRestore();
  await act(async () => renderer.unmount());
});
