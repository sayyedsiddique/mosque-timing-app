import { calculateSolarNoon } from '../src/utils/solarNoonUtils';
import {
  buildPrayerCacheKey,
  buildPrayerDisplayItems,
  formatDisplayDate,
  formatTo12HourParts,
  getLocalDateParts,
  msUntilNextLocalMidnight,
  parseAlAdhanDate,
  resolveCityDisplayLabel,
  stripApiTimezoneSuffix,
} from '../src/utils/prayerTimingUtils';
import {
  fetchMonthlyPrayerTimings,
  PrayerTimingApiError,
  _getInFlightRequestCount,
} from '../src/services/prayerTimingService';
import {
  getCachedPrayerTimingForLocation,
  getLatestKnownTimezoneForLocation,
  saveMonthlyPrayerTimings,
} from '../src/database/prayerTimingRepository';
import { getDatabase } from '../src/database/database';
import type { CityPrayerTimingRecord } from '../src/types/prayerTiming.types';

jest.mock('axios', () => {
  const actual = jest.requireActual('axios');
  const mockGet = jest.fn();
  const mockCreate = jest.fn(() => ({
    get: mockGet,
    defaults: { headers: {} },
  }));
  return {
    __esModule: true,
    default: {
      ...actual.default,
      create: mockCreate,
      isAxiosError: actual.default.isAxiosError,
    },
    isAxiosError: actual.isAxiosError,
    create: mockCreate,
    __mockGet: mockGet,
    __mockCreate: mockCreate,
  };
});

jest.mock('../src/database/database', () => ({
  getDatabase: jest.fn(),
}));

const mockedGet = (
  require('axios') as { __mockGet: jest.Mock }
).__mockGet;
const mockedCreate = (
  require('axios') as { __mockCreate: jest.Mock }
).__mockCreate;
const mockedGetDatabase = getDatabase as jest.Mock;

describe('solarNoonUtils (astronomical Zawal calculation)', () => {
  test('calculates solar noon accurately for Hyderabad across seasons', () => {
    // Hyderabad: 17.3850° N, 78.4867° E, Asia/Kolkata (UTC+05:30)
    // Mean local solar noon ≈ 12:00 + (82.5 - 78.4867)*4 ≈ 12:16:03 IST
    // Dec 21 EoT ≈ +1.9 min -> ~12:14 IST
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 12,
        day: 21,
        latitude: 17.385,
        longitude: 78.4867,
        timeZone: 'Asia/Kolkata',
      }),
    ).toBe('12:14');

    // Feb 11 EoT ≈ -14.2 min -> ~12:30 IST
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 2,
        day: 11,
        latitude: 17.385,
        longitude: 78.4867,
        timeZone: 'Asia/Kolkata',
      }),
    ).toBe('12:30');

    // Nov 3 EoT ≈ +16.4 min -> ~12:00 IST
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 11,
        day: 3,
        latitude: 17.385,
        longitude: 78.4867,
        timeZone: 'Asia/Kolkata',
      }),
    ).toBe('12:00');
  });

  test('handles DST and negative longitudes accurately', () => {
    // London: 51.5074° N, -0.1278° W
    // In winter (GMT, UTC+0): on Dec 25, 2026 EoT ≈ -0.1 min, lng -0.1278°W (+0.51 min)
    // Solar noon = 12:00:37 UTC → rounds to 12:01 GMT
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 12,
        day: 25,
        latitude: 51.5074,
        longitude: -0.1278,
        timeZone: 'Europe/London',
      }),
    ).toBe('12:01');

    // In summer (BST, UTC+1): solar noon ~13:03
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 6,
        day: 21,
        latitude: 51.5074,
        longitude: -0.1278,
        timeZone: 'Europe/London',
      }),
    ).toBe('13:02');

    // New York (EDT, UTC-4): -74.0060° W -> ~12:58 EDT
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 6,
        day: 21,
        latitude: 40.7128,
        longitude: -74.006,
        timeZone: 'America/New_York',
      }),
    ).toBe('12:58');
  });

  test('handles non-integer UTC offsets (Nepal +05:45)', () => {
    // Kathmandu: 27.7172° N, 85.3240° E, UTC+05:45
    const result = calculateSolarNoon({
      year: 2026,
      month: 9,
      day: 22,
      latitude: 27.7172,
      longitude: 85.324,
      timeZone: 'Asia/Kathmandu',
    });
    expect(result).toBe('11:57');
  });

  test('returns null for invalid dates, coordinates, or timezone', () => {
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 2,
        day: 30,
        latitude: 17.385,
        longitude: 78.4867,
        timeZone: 'Asia/Kolkata',
      }),
    ).toBeNull();
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 12,
        day: 21,
        latitude: 95,
        longitude: 78.4867,
        timeZone: 'Asia/Kolkata',
      }),
    ).toBeNull();
    expect(
      calculateSolarNoon({
        year: 2026,
        month: 12,
        day: 21,
        latitude: 17.385,
        longitude: 78.4867,
        timeZone: 'Invalid/Zone',
      }),
    ).toBeNull();
  });
});

describe('prayerTimingUtils', () => {
  test('strips API timezone suffixes and validates 24h strings', () => {
    expect(stripApiTimezoneSuffix('05:33 (IST)')).toBe('05:33');
    expect(stripApiTimezoneSuffix('17:42 (+05:30)')).toBe('17:42');
    expect(stripApiTimezoneSuffix('5:09')).toBe('05:09');
    expect(stripApiTimezoneSuffix('24:10')).toBe('');
    expect(stripApiTimezoneSuffix('bad')).toBe('');
    expect(stripApiTimezoneSuffix(null)).toBe('');
  });

  test('formats 24-hour times to readable 12-hour parts', () => {
    expect(formatTo12HourParts('00:00')).toEqual({
      formattedTime: '12:00',
      period: 'AM',
      displayTime: '12:00 AM',
    });
    expect(formatTo12HourParts('05:33 (IST)')).toEqual({
      formattedTime: '5:33',
      period: 'AM',
      displayTime: '5:33 AM',
    });
    expect(formatTo12HourParts('06:58')).toEqual({
      formattedTime: '6:58',
      period: 'AM',
      displayTime: '6:58 AM',
    });
    expect(formatTo12HourParts('12:28')).toEqual({
      formattedTime: '12:28',
      period: 'PM',
      displayTime: '12:28 PM',
    });
    expect(formatTo12HourParts('16:02')).toEqual({
      formattedTime: '4:02',
      period: 'PM',
      displayTime: '4:02 PM',
    });
    expect(formatTo12HourParts('17:42')).toEqual({
      formattedTime: '5:42',
      period: 'PM',
      displayTime: '5:42 PM',
    });
    expect(formatTo12HourParts('19:06')).toEqual({
      formattedTime: '7:06',
      period: 'PM',
      displayTime: '7:06 PM',
    });
    expect(formatTo12HourParts('')).toEqual({
      formattedTime: '—',
      period: '',
      displayTime: '—',
    });
    expect(formatTo12HourParts('invalid')).toEqual({
      formattedTime: '—',
      period: '',
      displayTime: '—',
    });
  });

  test('parses AlAdhan gregorian dates and respects location timezone', () => {
    expect(parseAlAdhanDate('21-12-2026')).toEqual({
      date: '2026-12-21',
      year: 2026,
      month: 12,
      day: 21,
    });
    expect(parseAlAdhanDate('32-12-2026')).toBeNull();
    expect(parseAlAdhanDate('not-a-date')).toBeNull();

    // 2026-12-21T20:00:00Z is already 2026-12-22 01:30 IST in Asia/Kolkata.
    const lateUtc = new Date('2026-12-21T20:00:00Z');
    expect(getLocalDateParts(lateUtc, 'Asia/Kolkata').date).toBe('2026-12-22');
    expect(getLocalDateParts(lateUtc, 'America/New_York').date).toBe('2026-12-21');

    const delayMs = msUntilNextLocalMidnight(lateUtc, 'Asia/Kolkata');
    expect(delayMs).toBeGreaterThan(22 * 3600 * 1000);
    expect(delayMs).toBeLessThan(23 * 3600 * 1000);
  });

  test('builds the six prayer display items in the exact required order', () => {
    const sample: CityPrayerTimingRecord = {
      id: 'k_2026-12-21',
      cacheKey: 'k',
      cityName: 'Hyderabad',
      latitude: 17.385,
      longitude: 78.4867,
      date: '2026-12-21',
      year: 2026,
      month: 12,
      timezone: 'Asia/Kolkata',
      calculationMethod: 1,
      school: 1,
      fajr: '05:27',
      sunrise: '06:43',
      zawal: '12:14',
      dhuhr: '12:20',
      asr: '16:12',
      maghrib: '17:45',
      isha: '19:01',
      updatedAt: '2026-12-21T00:00:00.000Z',
    };
    const items = buildPrayerDisplayItems(sample);
    expect(items.map(i => i.englishName)).toEqual([
      'Subha Sadiq',
      'Tulu Aftab',
      'Zawal',
      'Asr',
      'Maghrib',
      'Isha',
    ]);
    expect(items.map(i => i.arabicUrduName)).toEqual([
      'صبح صادق',
      'طلوع آفتاب',
      'زوال',
      'عصر',
      'مغرب',
      'عشاء',
    ]);
    // Ensure Zawal uses solar noon (12:14), not Dhuhr (12:20).
    expect(items[2].displayTime).toBe('12:14 PM');
  });

  test('formats city label and display date cleanly', () => {
    expect(
      resolveCityDisplayLabel(
        'Hyderabad',
        'Banjara Hills, Hyderabad, Telangana 500034',
      ),
    ).toBe('Hyderabad, Telangana');
    expect(resolveCityDisplayLabel('Mumbai', null)).toBe('Mumbai');
    expect(formatDisplayDate('2026-12-21', 'en')).toContain('2026');
  });
});

describe('prayerTimingService (AlAdhan API integration)', () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  test('uses isolated client without auth headers and computes astronomical zawal', async () => {
    expect(mockedCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'https://api.aladhan.com/v1',
      }),
    );
    const createConfig = mockedCreate.mock.calls[0][0];
    expect(createConfig.headers?.Authorization).toBeUndefined();

    mockedGet.mockResolvedValueOnce({
      data: {
        code: 200,
        status: 'OK',
        data: [
          {
            timings: {
              Fajr: '05:27 (IST)',
              Sunrise: '06:43 (IST)',
              Dhuhr: '12:25 (IST)', // Intentionally offset to verify zawal !== dhuhr
              Asr: '16:12 (IST)',
              Maghrib: '17:45 (IST)',
              Isha: '19:01 (IST)',
            },
            date: { gregorian: { date: '21-12-2026' } },
            meta: { timezone: 'Asia/Kolkata' },
          },
          {
            // Malformed entry should be skipped cleanly
            timings: { Fajr: 'bad' },
            date: { gregorian: { date: '22-12-2026' } },
            meta: { timezone: 'Asia/Kolkata' },
          },
        ],
      },
    });

    const records = await fetchMonthlyPrayerTimings({
      latitude: 17.385,
      longitude: 78.4867,
      year: 2026,
      month: 12,
      method: 1,
      school: 1,
      cityName: 'Hyderabad',
    });

    expect(mockedGet).toHaveBeenCalledWith('/calendar/2026/12', {
      params: {
        latitude: 17.385,
        longitude: 78.4867,
        method: 1,
        school: 1,
      },
    });
    expect(records).toHaveLength(1);
    expect(records[0].fajr).toBe('05:27');
    expect(records[0].dhuhr).toBe('12:25');
    expect(records[0].zawal).toBe('12:14'); // True astronomical solar noon!
    expect(records[0].zawal).not.toBe(records[0].dhuhr);
    expect(records[0].timezone).toBe('Asia/Kolkata');
  });

  test('deduplicates concurrent requests for same month/location/config', async () => {
    let resolveFn!: (value: unknown) => void;
    mockedGet.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFn = resolve;
        }),
    );

    const p1 = fetchMonthlyPrayerTimings({
      latitude: 17.385,
      longitude: 78.4867,
      year: 2026,
      month: 12,
    });
    const p2 = fetchMonthlyPrayerTimings({
      latitude: 17.385,
      longitude: 78.4867,
      year: 2026,
      month: 12,
    });

    expect(mockedGet).toHaveBeenCalledTimes(1);
    expect(_getInFlightRequestCount()).toBe(1);

    resolveFn({
      data: {
        code: 200,
        data: [
          {
            timings: {
              Fajr: '05:27 (IST)',
              Sunrise: '06:43 (IST)',
              Dhuhr: '12:14 (IST)',
              Asr: '16:12 (IST)',
              Maghrib: '17:45 (IST)',
              Isha: '19:01 (IST)',
            },
            date: { gregorian: { date: '21-12-2026' } },
            meta: { timezone: 'Asia/Kolkata' },
          },
        ],
      },
    });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual(r2);
    expect(_getInFlightRequestCount()).toBe(0);
  });

  test('rejects invalid API payload and invalid coordinates', async () => {
    await expect(
      fetchMonthlyPrayerTimings({
        latitude: 999,
        longitude: 78.4867,
        year: 2026,
        month: 12,
      }),
    ).rejects.toBeInstanceOf(PrayerTimingApiError);

    mockedGet.mockResolvedValueOnce({ data: { code: 500, data: [] } });
    await expect(
      fetchMonthlyPrayerTimings({
        latitude: 17.385,
        longitude: 78.4867,
        year: 2026,
        month: 12,
      }),
    ).rejects.toThrow('Unexpected response');
  });
});

describe('prayerTimingRepository (SQLite caching)', () => {
  const sampleHyd: CityPrayerTimingRecord = {
    id: `${buildPrayerCacheKey(17.385, 78.4867, 1, 1)}_2026-12-21`,
    cacheKey: buildPrayerCacheKey(17.385, 78.4867, 1, 1),
    cityName: 'Hyderabad',
    latitude: 17.385,
    longitude: 78.4867,
    date: '2026-12-21',
    year: 2026,
    month: 12,
    timezone: 'Asia/Kolkata',
    calculationMethod: 1,
    school: 1,
    fajr: '05:27',
    sunrise: '06:43',
    zawal: '12:14',
    dhuhr: '12:15',
    asr: '16:12',
    maghrib: '17:45',
    isha: '19:01',
    updatedAt: '2026-12-21T00:00:00.000Z',
  };

  test('saves monthly records inside a single transaction', async () => {
    const executeAsync = jest.fn(async (_sql: string, _params?: unknown[]) => ({
      rowsAffected: 1,
    }));
    const transaction = jest.fn(async cb => cb({ executeAsync }));
    mockedGetDatabase.mockResolvedValueOnce({ transaction });

    await saveMonthlyPrayerTimings([sampleHyd, { ...sampleHyd, date: '2026-12-22', id: 'id2' }]);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(executeAsync).toHaveBeenCalledTimes(2);
    expect(executeAsync.mock.calls[0][0]).toContain('ON CONFLICT');
  });

  test('matches nearby cached record and rejects distant city', async () => {
    const executeAsync = jest.fn(async () => ({
      rows: { _array: [sampleHyd], length: 1, item: () => sampleHyd },
    }));
    mockedGetDatabase.mockResolvedValue({ executeAsync });

    // Same city (~3 km away) -> cache HIT
    const hit = await getCachedPrayerTimingForLocation({
      latitude: 17.41,
      longitude: 78.49,
      date: '2026-12-21',
      calculationMethod: 1,
      school: 1,
      cityName: 'Hyderabad',
    });
    expect(hit).toEqual(sampleHyd);

    // Different city (Mumbai ~620 km away) -> cache MISS
    const missCity = await getCachedPrayerTimingForLocation({
      latitude: 19.076,
      longitude: 72.8777,
      date: '2026-12-21',
      calculationMethod: 1,
      school: 1,
      cityName: 'Mumbai',
    });
    expect(missCity).toBeNull();

    // Known timezone lookup returns Asia/Kolkata for Hyderabad only
    expect(
      await getLatestKnownTimezoneForLocation(17.4, 78.48, 'Hyderabad'),
    ).toBe('Asia/Kolkata');
    expect(
      await getLatestKnownTimezoneForLocation(19.076, 72.8777, 'Mumbai'),
    ).toBeNull();
  });
});
