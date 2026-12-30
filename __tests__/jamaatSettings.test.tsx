import { queryClient } from '../src/config/queryClient';
import React from 'react';
import {
  Alert,
  AppState,
  PermissionsAndroid,
  Platform,
  Switch,
  Text,
} from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, {
  AndroidNotificationSetting,
  AuthorizationStatus,
} from '@notifee/react-native';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { loadSettings } from '../src/services/storageService';
import { AppProvider } from '../src/store/AppContext';

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
}));

afterEach(() => queryClient.clear());

test('fresh install asks for permission after launch even with an empty mosque list', async () => {
  AppState.currentState = 'active';
  await AsyncStorage.clear();
  jest.clearAllMocks();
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
      <AppProvider launchComplete={false}>
        <ProfileScreen onOpenSettings={jest.fn()} />
      </AppProvider>,
    );
  });
  expect(native.requestPermission).not.toHaveBeenCalled();
  await act(async () => {
    renderer.update(
      <AppProvider>
        <ProfileScreen onOpenSettings={jest.fn()} />
      </AppProvider>,
    );
  });
  const labels = () =>
    renderer.root.findAllByType(Text).map(node => node.props.children);

  expect(native.requestPermission).toHaveBeenCalledTimes(1);
  expect(native.createTriggerNotification).not.toHaveBeenCalled();
  const control = (label: string) =>
    renderer.root
      .findAllByType(Switch)
      .find(node => node.props.accessibilityLabel === label)!.props;
  const change = async (label: string, enabled: boolean) => {
    await act(async () => {
      control(label).onValueChange(enabled);
    });
  };
  expect(control('Notifications').value).toBe(true);
  expect(labels()).not.toContain('Vibration');
  expect(labels()).not.toContain('Travel detection');
  expect(labels()).not.toContain('Alarm in Silent Mode');
  expect(control('Jamaat reminders').value).toBe(true);
  expect(labels()).not.toContain('Open notification settings');
  await change('Jamaat reminders', false);
  expect(await loadSettings()).toMatchObject({
    notificationsEnabled: true,
    jamaatEnabled: false,
  });
  await change('Notifications', false);
  expect(control('Jamaat reminders').disabled).toBe(true);
  expect(await loadSettings()).toMatchObject({
    notificationsEnabled: false,
    jamaatEnabled: false,
  });
  await change('Notifications', true);
  expect(control('Jamaat reminders').disabled).toBe(false);
  expect(control('Jamaat reminders').value).toBe(false);
  await change('Jamaat reminders', true);
  expect(native.createTriggerNotification).not.toHaveBeenCalled();
  await change('Notifications', false);
  native.getNotificationSettings.mockResolvedValue(
    status(AuthorizationStatus.DENIED),
  );
  await change('Notifications', true);
  expect(labels()).toContain('Notifications blocked');
  // Phone permission and the user's saved in-app choice are independent.
  expect(control('Notifications').value).toBe(true);
  await change('Notifications', false);
  expect(control('Notifications').value).toBe(false);
  await act(async () => renderer.unmount());
});

test('fresh install skips the prompt when already authorized and Android fallback can be switched off across restart', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  const native = jest.mocked(notifee);
  const locationPermission = jest
    .spyOn(PermissionsAndroid, 'check')
    .mockResolvedValue(true);
  await AsyncStorage.clear();
  jest.clearAllMocks();
  native.getNotificationSettings.mockResolvedValue({
    authorizationStatus: AuthorizationStatus.AUTHORIZED,
    android: { alarm: AndroidNotificationSetting.DISABLED },
  } as Awaited<ReturnType<typeof notifee.getNotificationSettings>>);
  let renderer!: ReactTestRenderer;
  const mount = async () => {
    await act(async () => {
      renderer = create(
        <AppProvider>
          <ProfileScreen onOpenSettings={jest.fn()} />
        </AppProvider>,
      );
    });
  };
  const findControl = (name: string) =>
    renderer.root
      .findAllByType(Switch)
      .find(node => node.props.accessibilityLabel === name);
  const control = (name: string) => findControl(name)!.props;
  try {
    await mount();
    expect(native.requestPermission).not.toHaveBeenCalled();
    expect(control('Notifications').value).toBe(true);
    expect(control('Jamaat reminders').disabled).toBe(false);
    expect(control('Vibration').disabled).toBe(false);
    expect(findControl('Alarm in Silent Mode')).toBeUndefined();
    native.cancelTriggerNotifications.mockClear();
    await act(async () => {
      control('Notifications').onValueChange(false);
    });
    expect(native.cancelTriggerNotifications).toHaveBeenCalledWith();
    expect((await loadSettings())?.notificationsEnabled).toBe(false);
    await act(async () => renderer.unmount());
    await mount();
    expect(control('Notifications').value).toBe(false);
    expect(control('Jamaat reminders').disabled).toBe(true);
  } finally {
    await act(async () => renderer?.unmount());
    locationPermission.mockRestore();
    platform.restore();
  }
});

test('previous denial offers settings once without repeating the system prompt', async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  AppState.currentState = 'active';
  const native = jest.mocked(notifee);
  native.getNotificationSettings.mockResolvedValue({
    authorizationStatus: AuthorizationStatus.DENIED,
  } as Awaited<ReturnType<typeof notifee.getNotificationSettings>>);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => {
      renderer = create(<AppProvider>{null}</AppProvider>);
    });
    await act(async () => {
      renderer.update(<AppProvider launchComplete={false}>{null}</AppProvider>);
    });
    await act(async () => {
      renderer.update(<AppProvider>{null}</AppProvider>);
    });
    expect(native.requestPermission).not.toHaveBeenCalled();
    expect(alert.mock.calls.filter(([title]) => title === 'Enable notifications?')).toHaveLength(1);
  } finally {
    await act(async () => renderer?.unmount());
    alert.mockRestore();
  }
});
