import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, { EventType } from '@notifee/react-native';
import { AppState } from 'react-native';
import { getToken } from '@react-native-firebase/messaging';
import { timingEvent } from '../backend/timingEvent';
import api from '../src/api/apiInstance';
import { getActiveMosque } from '../src/api/mosqueApis/mosqueApis';
import { saveFavorites, saveSettings } from '../src/services/storageService';
import {
  backgroundReconcile,
  receiveTiming,
  rememberNearby,
  syncAlerts,
} from '../src/services/timingAlerts';
import {
  updateMosqueNotifications,
  getRemindersForMosque,
} from '../src/services/notificationService';
import { handleNotificationEvent } from '../src/services/notificationInbox';
import { navigateToMosque } from '../src/navigation/notificationNavigation';
import type { Mosque } from '../src/types';

jest.mock('@react-native-firebase/app', () => ({
  getApps: () => [{ name: '[DEFAULT]' }],
}));
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: () => ({}),
  getToken: jest.fn(async () => 'first'),
}));
jest.mock('../src/api/apiInstance', () => ({ put: jest.fn() }));
jest.mock('../src/services/installationId', () => ({
  getInstallationId: async () => 'device',
}));
jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getActiveMosque: jest.fn(),
}));
jest.mock('../src/navigation/notificationNavigation', () => ({
  navigateToMosque: jest.fn(),
}));
jest.mock('../src/services/notificationService', () => ({
  ...jest.requireActual('../src/services/notificationService'),
  updateMosqueNotifications: jest.fn(),
}));

const meta = {
  eventId: 'one',
  placeId: 'a',
  scheduleVersion: 2,
  mosqueName: 'Test',
  timezone: 'UTC',
  updatedAt: '2026-01-01T00:00:00Z',
};
const row = { label: 'Asr', azaan: '16:00', jamaat: '16:30' };
const before = { asr: row };
const after = { asr: { ...row, jamaat: '16:45' } };
const data = timingEvent(before, after, meta)!;
const settings = {
  language: 'en',
  themeMode: 'dark',
  radiusKm: 1,
  notificationsEnabled: true,
} as const;
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await saveSettings(settings);
  await saveFavorites(['a']);
});

test('initial, equivalent and unchanged relative schedules stay silent', () => {
  expect(timingEvent(null, before, meta)).toBeNull();
  expect(
    timingEvent(before, { asr: { ...row, jamaat: '4:30 PM' } }, meta),
  ).toBeNull();
  const schedule = {
    maghrib: { label: 'Maghrib', jamaat: { sunsetOffsetMinutes: 5 } },
  };
  expect(timingEvent(schedule, schedule, meta)).toBeNull();
});
test('copy, consolidated changes, removals and special prayers', () => {
  expect(data.body).toBe(
    'Asr Jamaat timing at Test has changed from 4:30 PM to 4:45 PM.',
  );
  expect(
    timingEvent(before, { asr: { ...row, azaan: '15:50' } }, meta)?.title,
  ).toBe('Azaan Timing Updated');
  const multi = timingEvent(
    before,
    { ...after, jumma2: { label: 'Friday', jamaat: '13:00' } },
    meta,
  )!;
  expect(multi.title).toBe('Prayer Timings Updated');
  expect(JSON.parse(multi.changes)).toHaveLength(2);
  expect(
    JSON.parse(timingEvent(before, {}, meta)!.changes)[0].newTime,
  ).toBeNull();
});
test('full replacement deduplicates favourites, rotates token and revokes on opt-out', async () => {
  await syncAlerts([], true);
  await syncAlerts(['b', 'a', 'a'], true);
  await syncAlerts(['a', 'b'], true);
  expect(api.put).toHaveBeenCalledTimes(1);
  expect(api.put).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.objectContaining({ placeIds: ['a', 'b'] }),
  );
  jest.mocked(getToken).mockResolvedValueOnce('second');
  await syncAlerts(['a'], true);
  expect(api.put).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.objectContaining({ token: 'second', placeIds: ['a'] }),
  );
  await syncAlerts(['a'], false);
  expect(api.put).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.objectContaining({ token: null, placeIds: [], enabled: false }),
  );
});
test('foreground deduplicates versions, filters non-favourites and handles press', async () => {
  await receiveTiming({ data });
  await receiveTiming({ data });
  await receiveTiming({ data: { ...data, scheduleVersion: '1' } });
  await receiveTiming({ data: { ...data, placeId: 'b' } });
  expect(notifee.displayNotification).toHaveBeenCalledTimes(1);
  await handleNotificationEvent({
    type: EventType.PRESS,
    detail: { notification: { data } },
  });
  expect(navigateToMosque).toHaveBeenCalledWith('a');
});
test('background update reselects one source with stored lead even with alerts off', async () => {
  const prev = AppState.currentState;
  AppState.currentState = 'background';
  try {
    const mosque: Mosque = {
      placeId: 'a',
      name: 'Test',
      timezone: 'UTC',
      distanceKm: 1,
      address: '',
      latitude: 0,
      longitude: 0,
      timingAvailable: true,
      isVerified: true,
      prayerTimings: [{ prayer: 'Asr', ...row }],
    };
    const changed: Mosque = {
      ...mosque,
      prayerTimings: [{ prayer: 'Asr', ...after.asr }],
    };
    await saveSettings({
      ...settings,
      timingAlertsEnabled: false,
      remindBeforeMinutes: 10,
    });
    await rememberNearby([mosque, { ...mosque, placeId: 'b' }]);
    jest.mocked(getActiveMosque).mockResolvedValue(changed);
    await backgroundReconcile('a');
    expect(updateMosqueNotifications).toHaveBeenCalledTimes(1);
    expect(updateMosqueNotifications).toHaveBeenCalledWith(
      changed,
      false,
      expect.objectContaining({ leadMinutes: 10 }),
    );
    const now = new Date('2026-12-24T16:21:00Z');
    expect(getRemindersForMosque(changed, now, 10)[0].timestamp).toBe(
      Date.parse('2026-12-24T16:35:00Z'),
    );
  } finally {
    AppState.currentState = prev;
  }
});

test('denied permission revokes a previously eligible installation', async () => {
  await syncAlerts(['c'], true);
  jest.mocked(notifee.getNotificationSettings).mockResolvedValueOnce({
    ...(await notifee.getNotificationSettings()),
    authorizationStatus: 0,
  });
  await syncAlerts(['c'], true);
  expect(api.put).toHaveBeenLastCalledWith(
    expect.anything(),
    expect.objectContaining({ enabled: false, placeIds: [] }),
  );
});

test('a background alert already presented by APNs is never displayed twice', async () => {
  await receiveTiming(
    { data, notification: { title: data.title, body: data.body } },
    true,
  );
  expect(notifee.displayNotification).not.toHaveBeenCalled();
});

test('a disabled preference survives reload and filters local presentation', async () => {
  await saveSettings({ ...settings, timingAlertsEnabled: false });
  await receiveTiming({ data });
  expect(notifee.displayNotification).not.toHaveBeenCalled();
});
