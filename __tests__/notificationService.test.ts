import notifee, {
  AndroidNotificationSetting,
  AuthorizationStatus,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import {
  getJamaatPermission,
  openJamaatPermissionSettings,
  requestJamaatPermission,
  updateMosqueNotifications,
} from '../src/services/notificationService';
import type { Mosque } from '../src/types';

const native = jest.mocked(notifee);
const triggers = new Set<string>();
const mosque: Mosque = {
  placeId: 'mosque-a',
  name: 'Mosque A',
  address: '',
  latitude: 0,
  longitude: 0,
  distanceKm: 0.1,
  isVerified: true,
  timingAvailable: true,
  prayerTimings: [
    { prayer: 'Fajr', azaan: '', jamaat: '5:30 AM' },
    { prayer: 'Dhuhr', azaan: '', jamaat: '13:30' },
    { prayer: 'Asr', azaan: '', jamaat: '4:45 PM' },
    { prayer: 'Maghrib', azaan: '', jamaat: '18.15' },
    { prayer: 'Isha', azaan: '', jamaat: '8:30PM' },
    { prayer: 'Jummah', azaan: '', jamaat: '13:00' },
  ],
};

function settings(
  authorizationStatus: AuthorizationStatus,
  alarm = AndroidNotificationSetting.ENABLED,
): Awaited<ReturnType<typeof notifee.getNotificationSettings>> {
  return { authorizationStatus, android: { alarm } } as Awaited<
    ReturnType<typeof notifee.getNotificationSettings>
  >;
}

beforeEach(async () => {
  jest.clearAllMocks();
  AppState.currentState = 'active';
  jest.useFakeTimers().setSystemTime(new Date(2026, 10, 30, 4));
  await AsyncStorage.clear();
  triggers.clear();
  native.getTriggerNotificationIds.mockImplementation(async () => [
    ...triggers,
  ]);
  native.cancelTriggerNotifications.mockImplementation(async ids => {
    if (!ids) triggers.clear();
    ids?.forEach(id => triggers.delete(id));
  });
  native.getNotificationSettings.mockResolvedValue(
    settings(AuthorizationStatus.AUTHORIZED),
  );
  native.createTriggerNotification.mockImplementation(async ({ id }) => {
    triggers.add(id!);
    return id!;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('schedules the five daily prayers ten minutes before Jamaat within the trigger limit', async () => {
  await updateMosqueNotifications(mosque);

  expect(triggers.size).toBe(45);
  const today = native.createTriggerNotification.mock.calls.slice(0, 5);
  expect(today.map(([notice]) => notice.title)).toEqual(
    ['Fajr', 'Zuhr', 'Asr', 'Maghrib', 'Isha'].map(
      prayer => `${prayer} Jamaat · Mosque A`,
    ),
  );
  expect(today.map(([, trigger]) => trigger)).toEqual(
    [
      [5, 20],
      [13, 20],
      [16, 35],
      [18, 5],
      [20, 20],
    ].map(([hour, minute]) =>
      expect.objectContaining({
        timestamp: new Date(2026, 10, 30, hour, minute).getTime(),
      }),
    ),
  );
  expect(today[0][0].body).toBe(
    'Fajr ki Jamaat mein sirf 10 minutes baaki hain. Namaz ke liye tayyar ho jaiye!',
  );
});

test('keeps existing reminders on reconciliation and repairs a missing native trigger', async () => {
  await updateMosqueNotifications(mosque);
  native.createTriggerNotification.mockClear();
  await updateMosqueNotifications(mosque);
  expect(native.createTriggerNotification).not.toHaveBeenCalled();

  const missing = [...triggers][0];
  triggers.delete(missing);
  await updateMosqueNotifications(mosque);
  expect(native.createTriggerNotification).toHaveBeenCalledTimes(1);
  expect(triggers.has(missing)).toBe(true);
});

test('cancels the old mosque before creating new triggers, then clears an empty result', async () => {
  triggers.add('unrelated');
  await updateMosqueNotifications(mosque);
  native.createTriggerNotification.mockClear();

  await updateMosqueNotifications({ ...mosque, placeId: 'mosque-b' });
  expect(
    native.cancelTriggerNotifications.mock.invocationCallOrder[0],
  ).toBeLessThan(native.createTriggerNotification.mock.invocationCallOrder[0]);
  expect(
    [...triggers].filter(id => id.startsWith('jamaat:mosque-b:')),
  ).toHaveLength(45);
  expect([...triggers].some(id => id.startsWith('jamaat:mosque-a:'))).toBe(
    false,
  );
  expect(
    JSON.parse((await AsyncStorage.getItem('@jamaat/schedule'))!),
  ).toMatchObject({
    activeMosqueId: 'mosque-b',
  });

  await updateMosqueNotifications(null);
  expect([...triggers]).toEqual(['unrelated']);
  expect(await AsyncStorage.getItem('@jamaat/schedule')).toBeNull();
});

test('replaces edited timings, skipping invalid, missing and past occurrences', async () => {
  jest.setSystemTime(new Date(2026, 10, 30, 5, 26));
  await updateMosqueNotifications(mosque);
  expect([...triggers].filter(id => id.includes(':Fajr:'))).toHaveLength(8);

  native.createTriggerNotification.mockClear();
  await updateMosqueNotifications({
    ...mosque,
    prayerTimings: [
      { prayer: 'Fajr', azaan: '', jamaat: '05:26' },
      { prayer: 'Dhuhr', azaan: '', jamaat: '13:30' },
      { prayer: 'Asr', azaan: '', jamaat: '25:00' },
    ],
  });

  expect(triggers.size).toBe(17);
  // Eight updated Fajr reminders plus Friday Dhuhr replacing the removed Jummah.
  expect(native.createTriggerNotification).toHaveBeenCalledTimes(9);
  expect([...triggers].some(id => id.includes(':Jummah:'))).toBe(false);
  expect([...triggers]).not.toContain(
    `jamaat:mosque-a:Fajr:${new Date(2026, 11, 1, 5, 25).getTime()}`,
  );
});

test('skips scheduling when notification permission is denied', async () => {
  native.getNotificationSettings.mockResolvedValue({
    authorizationStatus: AuthorizationStatus.DENIED,
  } as Awaited<ReturnType<typeof notifee.getNotificationSettings>>);

  await expect(updateMosqueNotifications(mosque)).resolves.toBeUndefined();
  expect(native.createTriggerNotification).not.toHaveBeenCalled();
  expect(await AsyncStorage.getItem('@jamaat/schedule')).toBeNull();
});

test('handles an Android exact alarm denial and reconciles after access is granted', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  native.getNotificationSettings.mockResolvedValue({
    authorizationStatus: AuthorizationStatus.AUTHORIZED,
    android: { alarm: AndroidNotificationSetting.DISABLED },
  } as Awaited<ReturnType<typeof notifee.getNotificationSettings>>);

  await updateMosqueNotifications(mosque);
  expect(triggers.size).toBe(0);
  const permission = await getJamaatPermission();
  expect(permission).toBe('exact-alarm');
  await openJamaatPermissionSettings(permission);
  expect(native.openAlarmPermissionSettings).toHaveBeenCalledTimes(1);

  native.getNotificationSettings.mockResolvedValue(
    settings(AuthorizationStatus.AUTHORIZED),
  );
  await updateMosqueNotifications(mosque);
  expect(native.createChannel).toHaveBeenCalledTimes(1);
  expect(native.createTriggerNotification.mock.calls[0][1]).toMatchObject({
    alarmManager: { allowWhileIdle: true },
  });
  expect(triggers.size).toBe(45);
});

test('requests Android 13 notification permission once after the user denies it', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(33);
  const denied = settings(AuthorizationStatus.DENIED);
  native.getNotificationSettings.mockResolvedValue(denied);
  native.requestPermission.mockResolvedValue(denied);

  await expect(requestJamaatPermission()).resolves.toBe('blocked');
  await expect(requestJamaatPermission()).resolves.toBe('blocked');

  expect(native.requestPermission).toHaveBeenCalledTimes(1);
  expect(triggers.size).toBe(0);
});

test('requests iOS authorization without needing any mosque timings', async () => {
  native.getNotificationSettings.mockResolvedValueOnce(
    settings(AuthorizationStatus.NOT_DETERMINED),
  );
  await expect(requestJamaatPermission()).resolves.toBe('allowed');
  expect(native.requestPermission).toHaveBeenCalledTimes(1);
  expect(native.createTriggerNotification).not.toHaveBeenCalled();
});

test('handles a reminder on the previous calendar day', async () => {
  jest.setSystemTime(new Date(2026, 10, 30, 23, 50));

  await updateMosqueNotifications({
    ...mosque,
    prayerTimings: [{ prayer: 'Fajr', azaan: '', jamaat: '12:02 AM' }],
  });

  expect(native.createTriggerNotification.mock.calls[0][1]).toMatchObject({
    timestamp: new Date(2026, 10, 30, 23, 52).getTime(),
  });
});

test('only the master switch clears other scheduled app notifications', async () => {
  triggers.add('another-feature');
  await updateMosqueNotifications(mosque);
  await updateMosqueNotifications(null);
  expect([...triggers]).toEqual(['another-feature']);
  await updateMosqueNotifications(null, true);
  expect(triggers.size).toBe(0);
});
