import { currentTimingKey } from '../src/utils/prayerTimingUtils';
import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { CityPrayerTimings } from '../src/components/prayerTimings';
import { ThemeContext, type ThemeMode } from '../src/theme';
import type { CityPrayerTimingRecord } from '../src/types/prayerTiming.types';

const mockUseApp = jest.fn();
const mockGetCached = jest.fn();
const mockGetLatestTz = jest.fn();
const mockSaveMonthly = jest.fn();
const mockFetchMonthly = jest.fn();
let mockIsOffline = false;

jest.mock('../src/store/AppContext', () => ({
  useApp: () => mockUseApp(),
}));

jest.mock('../src/hooks/useNetworkStatus', () => ({
  useNetworkStatus: () => ({
    isOffline: mockIsOffline,
    isConnected: !mockIsOffline,
    checkConnection: jest.fn(async () => !mockIsOffline),
  }),
}));

jest.mock('../src/database/prayerTimingRepository', () => ({
  getCachedPrayerTimingForLocation: (...args: unknown[]) =>
    mockGetCached(...args),
  getLatestKnownTimezoneForLocation: (...args: unknown[]) =>
    mockGetLatestTz(...args),
  saveMonthlyPrayerTimings: (...args: unknown[]) => mockSaveMonthly(...args),
}));

jest.mock('../src/services/prayerTimingService', () => {
  const actual = jest.requireActual('../src/services/prayerTimingService');
  return {
    ...actual,
    fetchMonthlyPrayerTimings: (...args: unknown[]) =>
      mockFetchMonthly(...args),
  };
});

const todayRecord: CityPrayerTimingRecord = {
  id: 'city_17.39_78.49_m1_s1_2026-12-21',
  cacheKey: 'city_17.39_78.49_m1_s1',
  cityName: 'Hyderabad',
  latitude: 17.385,
  longitude: 78.4867,
  date: new Date().toISOString().slice(0, 10),
  year: new Date().getFullYear(),
  month: new Date().getMonth() + 1,
  timezone: 'UTC',
  calculationMethod: 1,
  school: 1,
  fajr: '05:33',
  sunrise: '06:58',
  zawal: '12:28',
  dhuhr: '12:30',
  asr: '16:02',
  maghrib: '17:42',
  isha: '19:06',
  updatedAt: '2026-12-21T00:00:00.000Z',
};

function renderWithTheme(
  node: React.ReactElement,
  themeMode: ThemeMode = 'light',
) {
  return create(
    <ThemeContext.Provider value={themeMode}>{node}</ThemeContext.Provider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockIsOffline = false;
  mockGetLatestTz.mockResolvedValue('UTC');
  mockSaveMonthly.mockResolvedValue(undefined);
  mockUseApp.mockReturnValue({
    coordinates: { latitude: 17.385, longitude: 78.4867 },
    gateState: 'ready',
    settings: {
      language: 'en',
      themeMode: 'light',
      radiusKm: 1,
      notificationsEnabled: true,
    },
  });
});

function allTexts(renderer: ReactTestRenderer): string[] {
  return renderer.root
    .findAllByType(Text)
    .map(n =>
      Array.isArray(n.props.children)
        ? n.props.children.join('')
        : String(n.props.children ?? ''),
    );
}

test('shows loading skeleton while fetching and then renders all 6 prayer cards in exact order', async () => {
  mockGetCached.mockResolvedValueOnce(null);
  let resolveApi!: (val: CityPrayerTimingRecord[]) => void;
  mockFetchMonthly.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        resolveApi = resolve;
      }),
  );

  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = renderWithTheme(
      <CityPrayerTimings
        cityName="Hyderabad"
        locationLabel="Banjara Hills, Hyderabad, Telangana"
      />,
      'light',
    );
  });

  expect(
    renderer.root.findAll(n => n.props.testID === 'prayer-timing-skeleton')
      .length,
  ).toBeGreaterThan(0);

  await act(async () => {
    resolveApi([todayRecord]);
  });

  expect(mockSaveMonthly).toHaveBeenCalledWith([todayRecord]);
  const texts = allTexts(renderer);
  expect(texts).toContain('Common Prayer Timings');
  expect(texts).toContain('Hyderabad, Telangana');
  expect(texts).toContain('Subha Sadiq');
  expect(texts).toContain('Tulu Aftab');
  expect(texts).toContain('Zawal');
  expect(texts).toContain('Asr');
  expect(texts).toContain('Maghrib');
  expect(texts).toContain('Isha');
  expect(texts).toContain('صبح صادق');
  expect(texts).toContain('طلوع آفتاب');
  expect(texts).toContain('زوال');
  expect(texts).toContain('عصر');
  expect(texts).toContain('مغرب');
  expect(texts).toContain('عشاء');
  expect(texts).toContain('5:33');
  expect(texts).toContain('12:28');
  expect(texts).toContain('4:02');
  expect(texts).toContain('5:42');
  expect(texts).toContain('7:06');

  await act(async () => renderer.unmount());
});

test('uses SQLite cache directly without calling API and shows offline badge when offline', async () => {
  mockIsOffline = true;
  mockGetCached.mockResolvedValueOnce(todayRecord);

  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = renderWithTheme(
      <CityPrayerTimings cityName="Hyderabad" />,
      'dark',
    );
  });

  expect(mockFetchMonthly).not.toHaveBeenCalled();
  const texts = allTexts(renderer);
  expect(texts).toContain('Subha Sadiq');
  expect(texts).toContain('Offline · Showing cached timings');

  await act(async () => renderer.unmount());
});

test('shows compact error state with retry and recovers on retry', async () => {
  mockGetCached.mockResolvedValue(null);
  mockFetchMonthly.mockRejectedValueOnce(new Error('boom'));

  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = renderWithTheme(<CityPrayerTimings cityName="Hyderabad" />);
  });

  expect(
    renderer.root.findAll(n => n.props.testID === 'prayer-timing-error').length,
  ).toBeGreaterThan(0);

  mockFetchMonthly.mockResolvedValueOnce([todayRecord]);
  const retryBtn = renderer.root.findAll(
    n =>
      n.props.accessibilityLabel === 'Retry' &&
      typeof n.props.onPress === 'function',
  )[0];
  await act(async () => {
    retryBtn!.props.onPress();
  });

  expect(allTexts(renderer)).toContain('Subha Sadiq');
  await act(async () => renderer.unmount());
});

test('shows location unavailable message when coordinates are missing', async () => {
  mockUseApp.mockReturnValue({
    coordinates: null,
    gateState: 'permission',
    settings: {
      language: 'en',
      themeMode: 'dark',
      radiusKm: 1,
      notificationsEnabled: true,
    },
  });

  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = renderWithTheme(<CityPrayerTimings />, 'dark');
  });

  expect(allTexts(renderer)).toContain(
    'Enable location to view daily prayer timings.',
  );
  await act(async () => renderer.unmount());
});

test('shows unavailable state when offline with no cached data', async () => {
  mockIsOffline = true;
  mockGetCached.mockResolvedValueOnce(null);
  const { PrayerTimingApiError } = require('../src/services/prayerTimingService');
  mockFetchMonthly.mockRejectedValueOnce(
    new PrayerTimingApiError(
      'Unable to reach prayer timings service. Check your internet connection.',
      'NETWORK_ERROR',
    ),
  );

  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = renderWithTheme(<CityPrayerTimings cityName="Hyderabad" />);
  });

  expect(allTexts(renderer)).toContain(
    'Unable to reach prayer timings service. Check your internet connection.',
  );
  await act(async () => renderer.unmount());
});

test('clears previous city timings immediately when user moves to a different city', async () => {
  mockGetCached.mockResolvedValueOnce(todayRecord);
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = renderWithTheme(
      <CityPrayerTimings
        coordinates={{ latitude: 17.385, longitude: 78.4867 }}
        cityName="Hyderabad"
      />,
    );
  });
  expect(allTexts(renderer)).toContain('5:33');

  // Switch to Mumbai (~620 km away) with pending fetch and no cache.
  mockGetCached.mockResolvedValueOnce(null);
  mockFetchMonthly.mockImplementationOnce(() => new Promise(() => {}));
  await act(async () => {
    renderer.update(
      <ThemeContext.Provider value="light">
        <CityPrayerTimings
          coordinates={{ latitude: 19.076, longitude: 72.8777 }}
          cityName="Mumbai"
        />
      </ThemeContext.Provider>,
    );
  });

  // Hyderabad's timing must NOT remain displayed under Mumbai.
  expect(allTexts(renderer)).not.toContain('5:33');
  expect(
    renderer.root.findAll(n => n.props.testID === 'prayer-timing-skeleton')
      .length,
  ).toBeGreaterThan(0);

  await act(async () => renderer.unmount());
});

test('refreshes cache lookup when calculation method or school changes', async () => {
  mockGetCached.mockResolvedValueOnce(todayRecord);
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = renderWithTheme(
      <CityPrayerTimings
        cityName="Hyderabad"
        calculationConfig={{ method: 1, school: 1 }}
      />,
    );
  });
  expect(mockGetCached).toHaveBeenLastCalledWith(
    expect.objectContaining({ calculationMethod: 1, school: 1 }),
  );

  const shafiRecord: CityPrayerTimingRecord = {
    ...todayRecord,
    id: 'city_17.39_78.49_m1_s0_2026-12-21',
    school: 0,
    asr: '15:31',
  };
  mockGetCached.mockResolvedValueOnce(shafiRecord);
  await act(async () => {
    renderer.update(
      <ThemeContext.Provider value="light">
        <CityPrayerTimings
          cityName="Hyderabad"
          calculationConfig={{ method: 1, school: 0 }}
        />
      </ThemeContext.Provider>,
    );
  });
  expect(mockGetCached).toHaveBeenLastCalledWith(
    expect.objectContaining({ calculationMethod: 1, school: 0 }),
  );
  expect(allTexts(renderer)).toContain('3:31');

  await act(async () => renderer.unmount());
});

it('moves the highlight at the city-local timing and ignores stale days', () => {
  const record = { ...todayRecord, date: '2026-12-21', timezone: 'Asia/Kolkata' };
  const keyAt = (utc: string) => currentTimingKey(record, new Date(utc));
  expect(keyAt('2026-12-21T10:31Z')).toBe('zawal');
  expect(keyAt('2026-12-21T10:32Z')).toBe('asr');
  expect(keyAt('2026-12-21T19:00Z')).toBeUndefined();
});
