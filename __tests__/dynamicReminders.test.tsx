import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import notifee from '@notifee/react-native';
import apiInstance from '../src/api/apiInstance';
import { AppProvider } from '../src/store/AppContext';
import { queryClient } from '../src/config/queryClient';

test('nearest API schedule triggers five minutes early in India, including Friday and expiry', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-17T16:34:00+05:30'));
  const schedule = (distanceKm: number, jamaat: string) => ({
    placeId: 'mosque-' + distanceKm,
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
      ['Asr Jamaat Reminder', Date.parse('2026-12-17T16:40:00+05:30')],
      ['Jummah Jamaat Reminder', Date.parse('2026-12-18T12:55:00+05:30')],
      ['Jummah Jamaat Reminder', Date.parse('2026-12-18T13:40:00+05:30')],
      ['Asr Jamaat Reminder', Date.parse('2026-12-18T16:40:00+05:30')],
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
