import { saveSettings } from '../src/services/storageService';
import { AppState } from 'react-native';
import * as location from '../src/services/locationService';
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import notifee from '@notifee/react-native';
import apiInstance from '../src/api/apiInstance';
import { AppProvider } from '../src/store/AppContext';
import { queryClient } from '../src/config/queryClient';

beforeEach(async () => {
  await saveSettings({ notificationsEnabled: true, radiusKm: 1, language: 'en' });
});

test('nearest API schedule triggers ten minutes early in India, including Friday and expiry', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-17T16:34:00+05:30'));
  const schedule = (distanceKm: number, jamaat: string) => ({
    placeId: 'mosque-' + distanceKm,
    name: 'Mosque ' + distanceKm,
    distanceKm,
    prayerSchedule: {
      timezone: 'Asia/Kolkata',
      effectiveFrom: '2026-12-17',
      effectiveUntil: '2026-12-18',
      prayerTimes: {
        asr: { azaan: '16:30', jamaat },
        dhuhr: { jamaat: '13:30' },
        jumma: [{ jamaat: '13:00' }, { jamaat: '13:45' }],
      },
    },
  });
  const get = jest.spyOn(apiInstance, 'get').mockResolvedValue({
    data: { data: [schedule(0.9, '16:41'), schedule(0.2, '16:45')] },
  });
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => {
      renderer = create(<AppProvider>{null}</AppProvider>);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10);
    });
    expect(get).toHaveBeenCalledWith('/mosques/nearby', expect.anything());
    const calls = jest.mocked(notifee.createTriggerNotification).mock.calls;
    expect(
      calls.map(([notice, trigger]) => [
        notice.title,
        'timestamp' in trigger && trigger.timestamp,
      ]),
    ).toEqual([
      ['Asr Jamaat · Mosque 0.2', Date.parse('2026-12-17T16:35:00+05:30')],
      ['Jummah Jamaat · Mosque 0.2', Date.parse('2026-12-18T12:50:00+05:30')],
      ['Jummah Jamaat · Mosque 0.2', Date.parse('2026-12-18T13:35:00+05:30')],
      ['Asr Jamaat · Mosque 0.2', Date.parse('2026-12-18T16:35:00+05:30')],
    ]);
    expect(
      calls.every(([notice]) => notice.id?.startsWith('jamaat:mosque-0.2:')),
    ).toBe(true);
  } finally {
    await act(async () => renderer?.unmount());
    queryClient.clear();
    jest.restoreAllMocks();
    jest.useRealTimers();
  }
});

test('moving to Sheikhpet replaces old alarms with the Zuhr shown on Home', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-17T12:00:00+05:30'));
  const previous = AppState.currentState;
  AppState.currentState = 'active';
  const watch = jest.spyOn(location, 'watchForegroundLocation');
  const mosque = (placeId: string, jamaat: string) => ({
    placeId,
    name: placeId + ' Masjid',
    distanceKm: 0.3,
    prayerSchedule: {
      timezone: 'Asia/Kolkata',
      effectiveUntil: '2026-12-17',
      prayerTimes: { dhuhr: { jamaat } },
    },
  });
  const get = jest.spyOn(apiInstance, 'get').mockResolvedValue({
    data: { data: [mosque('telisari', '13:00')] },
  });
  const native = jest.mocked(notifee);
  native.createTriggerNotification.mockClear();
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => {
      renderer = create(<AppProvider>{null}</AppProvider>);
    });
    const flush = () =>
      act(async () => {
        await jest.advanceTimersByTimeAsync(10);
      });
    await flush();
    const old = native.createTriggerNotification.mock.calls[0][0].id!;
    expect(old).toContain('telisari');
    native.getTriggerNotificationIds.mockResolvedValue([old]);
    get.mockResolvedValue({
      data: {
        data: [
          { placeId: 'unscheduled', name: 'Local Masjid', distanceKm: 0.1 },
          mosque('sheikhpet', '13:30'),
        ],
      },
    });
    await act(async () => {
      watch.mock.calls[0][0]({ latitude: 17.4, longitude: 78.4 });
    });
    await flush();
    expect(native.cancelTriggerNotifications).toHaveBeenCalledWith([old]);
    expect(native.createTriggerNotification).toHaveBeenLastCalledWith(
      expect.objectContaining({
        title: 'Zuhr Jamaat · sheikhpet Masjid',
        id: expect.stringContaining('jamaat:sheikhpet:'),
      }),
      expect.objectContaining({
        timestamp: Date.parse('2026-12-17T13:20:00+05:30'),
      }),
    );
  } finally {
    await act(async () => renderer?.unmount());
    native.getTriggerNotificationIds.mockResolvedValue([]);
    AppState.currentState = previous;
    queryClient.clear();
    jest.restoreAllMocks();
    jest.useRealTimers();
  }
});
