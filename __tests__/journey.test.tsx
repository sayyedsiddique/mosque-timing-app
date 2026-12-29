import React from 'react';
import { AppState, DeviceEventEmitter, NativeModules } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import notifee from '@notifee/react-native';
import apiInstance from '../src/api/apiInstance';
import { queryClient } from '../src/config/queryClient';
import * as locationService from '../src/services/locationService';
import { AppProvider, useApp } from '../src/store/AppContext';
import { saveSettings } from '../src/services/storageService';
import { createJourneyTracker, journeyMode } from '../src/utils/journey';

test('a GPS outage, inaccurate fix or short stop cannot confirm arrival', () => {
  const track = createJourneyTracker();
  const sample = (seconds: number, latitude: number, accuracy = 10) => {
    const timestamp = seconds * 1000;
    return track({ latitude, longitude: 78, accuracy, timestamp }, timestamp);
  };
  expect(sample(0, 17)).toBe('publish');
  expect(sample(30, 17.004)).toBe('pause');
  expect(sample(60, 17.004)).toBe('pause');
  expect(sample(360, 17.004, 500)).toBe('wait');
  expect(sample(390, 17.004)).toBe('wait');
  for (let time = 450; time <= 690; time += 60)
    expect(sample(time, 17.0048)).toBe('wait');
  expect(sample(750, 17.0048)).toBe('publish');
});

test('background travel cancels alarms and only fetches after five stable minutes', async () => {
  const changes = jest.spyOn(AppState, 'addEventListener');
  const previous = AppState.currentState;
  AppState.currentState = 'active';
  const native = {
    start: jest.fn(async () => {}),
    setFence: jest.fn(),
    stop: jest.fn(),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  };
  NativeModules.JourneyLocation = native;
  jest.useFakeTimers().setSystemTime(new Date('2026-12-17T12:00:00+05:30'));
  await saveSettings({
    language: 'en',
    radiusKm: 1,
    notificationsEnabled: true,
    journeyMonitoring: false,
  });
  const response = (placeId: string) => ({
    data: {
      data: [
        {
          placeId,
          name: placeId + ' Masjid',
          distanceKm: 0.2,
          prayerSchedule: {
            timezone: 'Asia/Kolkata',
            effectiveUntil: '2026-12-17',
            prayerTimes: { dhuhr: { jamaat: '13:30' } },
          },
        },
      ],
    },
  });
  const get = jest
    .spyOn(apiInstance, 'get')
    .mockResolvedValue(response('origin'));
  let renderer!: ReactTestRenderer;
  let app!: ReturnType<typeof useApp>;
  function Probe() {
    app = useApp();
    return null;
  }
  const fix = async (speed: number, latitude: number) => {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(60000);
      DeviceEventEmitter.emit('JourneyFix', {
        speed,
        latitude,
        longitude: 78.4,
        timestamp: Date.now(),
        accuracy: 10,
      });
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10);
    });
  };
  try {
    await act(async () => {
      renderer = create(
        <AppProvider>
          <Probe />
        </AppProvider>,
      );
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10);
    });
    expect(native.start).toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    await fix(0, 17);
    expect(native.setFence).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'walking', radiusMeters: 500 }),
    );
    const notices = jest.mocked(notifee.createTriggerNotification);
    const id = notices.mock.calls[0][0].id!;
    jest.mocked(notifee.getTriggerNotificationIds).mockResolvedValue([id]);
    get.mockClear().mockResolvedValue(response('sheikhpet'));
    notices.mockClear();
    AppState.currentState = 'background';
    await fix(18, 17.1);
    expect(notifee.cancelTriggerNotifications).toHaveBeenCalledWith([id]);
    await fix(0, 17.1);
    await fix(0, 17.1);
    await fix(20, 17.4);
    for (let i = 0; i < 5; i++) await fix(0, 17.4);
    expect(get).not.toHaveBeenCalled();
    expect(notices).not.toHaveBeenCalled();
    await fix(0, 17.4);
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith(
      '/mosques/nearby',
      expect.objectContaining({
        params: expect.objectContaining({ lat: 17.4, lng: 78.4 }),
      }),
    );
    expect(notices).toHaveBeenCalledWith(
      expect.objectContaining({
        id: expect.stringContaining('jamaat:sheikhpet:'),
      }),
      expect.objectContaining({
        timestamp: Date.parse('2026-12-17T13:20:00+05:30'),
      }),
    );

    AppState.currentState = 'active';
    await fix(14, 17.5);
    const fresh = jest
      .spyOn(locationService, 'getJourneyFix')
      .mockImplementation(async () => ({
        latitude: 17.6,
        longitude: 78.4,
        speed: 0,
        accuracy: 130,
        timestamp: Date.now(),
      }));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(600000);
    });
    expect(fresh).toHaveBeenCalledTimes(1);
    expect(app.travelling).toBe(true);
    await act(async () => {
      for (const [event, listener] of changes.mock.calls) {
        if (event === 'change') listener('active');
      }
    });
    expect(fresh).toHaveBeenCalledTimes(2);
    expect(app.travelling).toBe(true);
    fresh.mockRejectedValueOnce(new Error('GPS timeout'));
    await act(async () => {
      await app.arrival.check(true);
    });
    expect(app.arrival.failed).toBe(true);
    expect(app.travelling).toBe(true);
    get.mockClear().mockResolvedValue(response('home'));
    notices.mockClear();
    await act(async () => {
      await app.arrival.check(true);
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(20);
    });
    expect(app.travelling).toBe(false);
    expect(app.coordinates?.latitude).toBe(17.6);
    expect(get).toHaveBeenCalledTimes(1);
    expect(notices).toHaveBeenCalledWith(
      expect.objectContaining({ id: expect.stringContaining('jamaat:home:') }),
      expect.anything(),
    );
    await fix(12, 17.7);
    expect(app.travelling).toBe(true);
  } finally {
    await act(async () => renderer?.unmount());
    delete NativeModules.JourneyLocation;
    queryClient.clear();
    AppState.currentState = previous;
    jest.restoreAllMocks();
    jest.useRealTimers();
  }
});

test.each([
  [0, 'walking'],
  [6, 'walking'],
  [6.01, 'local'],
  [25, 'local'],
  [25.01, 'high'],
])('classifies %s km/h as %s', (speed, expected) => {
  expect(journeyMode(Number(speed))).toBe(expected);
});

test('re-centres each fence on exit, limits local lookups and suppresses high-speed lookups', () => {
  const register = jest.fn();
  const track = createJourneyTracker(register);
  let timestamp = 0;
  const sample = (meters: number, kmh: number) => {
    timestamp += 60000;
    return track(
      {
        latitude: meters / 111195,
        longitude: 0,
        accuracy: 5,
        speed: kmh / 3.6,
        timestamp,
      },
      timestamp,
    );
  };
  expect(sample(0, 0)).toBe('publish');
  expect(sample(490, 5)).toBe('wait');
  expect(sample(510, 5)).toBe('publish');
  expect(sample(600, 15)).toBe('pause');
  expect(sample(2590, 15)).toBe('wait');
  expect(sample(2610, 15)).toBe('local');
  expect(sample(2800, 15)).toBe('wait');
  expect(sample(3000, 30)).toBe('pause');
  expect(sample(12990, 90)).toBe('wait');
  expect(sample(13010, 90)).toBe('wait');
  expect(register.mock.calls.map(([fence]) => fence.radiusMeters)).toEqual([
    500, 500, 2000, 2000, 10000, 10000,
  ]);
  expect(sample(13500, 0)).toBe('pause');
  expect(register).toHaveBeenLastCalledWith(
    expect.objectContaining({ checkingStop: true }),
  );
  for (let i = 0; i < 4; i++) expect(sample(13500, 0)).toBe('wait');
  expect(sample(13500, 0)).toBe('publish');
  expect(register).toHaveBeenLastCalledWith(
    expect.objectContaining({ checkingStop: false, radiusMeters: 500 }),
  );
});

test.each([
  [90, 45],
  [150, 90],
  [15, 135],
])(
  'indoor arrival with %im accuracy and %is updates needs ten stable minutes',
  (accuracy, interval) => {
    const track = createJourneyTracker();
    const sample = (seconds: number, speed: number, precision = accuracy) => {
      const timestamp = seconds * 1000;
      return track(
        { latitude: 17, longitude: 78, speed, accuracy: precision, timestamp },
        timestamp,
      );
    };
    expect(sample(0, 12, 10)).toBe('pause');
    for (let time = 60; time < 660; time += interval)
      expect(sample(time, 0)).not.toBe('publish');
    expect(sample(660, 0)).toBe('publish');
  },
);

test('no arrival on a long outage, resumed motion or a changing location', () => {
  const track = createJourneyTracker();
  const sample = (seconds: number, latitude: number, speed = 0) => {
    const timestamp = seconds * 1000;
    return track(
      { latitude, longitude: 78, speed, accuracy: 90, timestamp },
      timestamp,
    );
  };
  expect(sample(0, 17, 12)).toBe('pause');
  sample(60, 17);
  expect(sample(720, 17)).not.toBe('publish');
  for (let t = 780; t <= 1800; t += 60)
    expect(sample(t, 17 + t / 100000, t === 1200 ? 12 : 0)).not.toBe('publish');
});
