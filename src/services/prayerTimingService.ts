import axios from 'axios';
import type {
  AlAdhanCalendarResponse,
  AlAdhanDayData,
  CityPrayerTimingRecord,
  FetchMonthlyPrayerTimingsParams,
} from '../types/prayerTiming.types';
import { calculateSolarNoon } from '../utils/solarNoonUtils';
import {
  buildPrayerCacheKey,
  buildPrayerRecordId,
  DEFAULT_PRAYER_CALCULATION,
  isValidCoordinates,
  isValidTimezone,
  parseAlAdhanDate,
  stripApiTimezoneSuffix,
} from '../utils/prayerTimingUtils';

const ALADHAN_BASE_URL = 'https://api.aladhan.com/v1';

/**
 * Dedicated axios client for the public AlAdhan Prayer Times API.
 * Intentionally isolated from `apiInstance` so no backend Authorization tokens
 * or private headers are ever sent to third-party servers.
 */
const alAdhanClient = axios.create({
  baseURL: ALADHAN_BASE_URL,
  timeout: 15_000,
  headers: {
    Accept: 'application/json',
  },
});

export class PrayerTimingApiError extends Error {
  readonly code:
    | 'INVALID_PARAMS'
    | 'NETWORK_ERROR'
    | 'TIMEOUT'
    | 'BAD_RESPONSE'
    | 'SERVER_ERROR';

  constructor(
    message: string,
    code: PrayerTimingApiError['code'],
  ) {
    super(message);
    this.name = 'PrayerTimingApiError';
    this.code = code;
  }
}

/** Tracks active monthly requests to prevent duplicate concurrent API calls. */
const inFlightRequests = new Map<string, Promise<CityPrayerTimingRecord[]>>();

function transformDayEntry(
  entry: AlAdhanDayData,
  params: {
    latitude: number;
    longitude: number;
    method: number;
    school: number;
    cityName: string;
    cacheKey: string;
    updatedAt: string;
  },
): CityPrayerTimingRecord | null {
  const parsedDate = parseAlAdhanDate(entry.date?.gregorian?.date);
  if (!parsedDate) return null;

  const timings = entry.timings;
  if (!timings) return null;

  const fajr = stripApiTimezoneSuffix(timings.Fajr);
  const sunrise = stripApiTimezoneSuffix(timings.Sunrise);
  const dhuhr = stripApiTimezoneSuffix(timings.Dhuhr);
  const asr = stripApiTimezoneSuffix(timings.Asr);
  const maghrib = stripApiTimezoneSuffix(timings.Maghrib);
  const isha = stripApiTimezoneSuffix(timings.Isha);

  // Skip entries missing essential core prayer timings.
  if (!fajr || !sunrise || !asr || !maghrib || !isha) {
    return null;
  }

  const metaTimezone = entry.meta?.timezone;
  const timezone = isValidTimezone(metaTimezone) ? metaTimezone : '';

  // Zawal MUST be calculated astronomically as local solar noon — never
  // blindly substituted with the API's Dhuhr value.
  const zawal = timezone
    ? calculateSolarNoon({
        year: parsedDate.year,
        month: parsedDate.month,
        day: parsedDate.day,
        latitude: params.latitude,
        longitude: params.longitude,
        timeZone: timezone,
      }) ?? ''
    : '';

  return {
    id: buildPrayerRecordId(params.cacheKey, parsedDate.date),
    cacheKey: params.cacheKey,
    cityName: params.cityName,
    latitude: params.latitude,
    longitude: params.longitude,
    date: parsedDate.date,
    year: parsedDate.year,
    month: parsedDate.month,
    timezone,
    calculationMethod: params.method,
    school: params.school,
    fajr,
    sunrise,
    zawal,
    dhuhr,
    asr,
    maghrib,
    isha,
    updatedAt: params.updatedAt,
  };
}

/**
 * Fetches a full calendar month of prayer timings from the AlAdhan API.
 * Deduplicates concurrent requests for the same location, month, method, and school.
 */
export function fetchMonthlyPrayerTimings(
  params: FetchMonthlyPrayerTimingsParams,
): Promise<CityPrayerTimingRecord[]> {
  const {
    latitude,
    longitude,
    year,
    month,
    method = DEFAULT_PRAYER_CALCULATION.method,
    school = DEFAULT_PRAYER_CALCULATION.school,
    cityName = '',
  } = params;

  if (
    !isValidCoordinates(latitude, longitude) ||
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2200 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    !Number.isInteger(method) ||
    method < 0 ||
    !Number.isInteger(school) ||
    (school !== 0 && school !== 1)
  ) {
    return Promise.reject(
      new PrayerTimingApiError(
        'Invalid location or date parameters for prayer timings.',
        'INVALID_PARAMS',
      ),
    );
  }

  const cacheKey = buildPrayerCacheKey(latitude, longitude, method, school);
  const requestKey = `${cacheKey}_${year}_${month}`;

  const existing = inFlightRequests.get(requestKey);
  if (existing) {
    return existing;
  }

  const request = (async (): Promise<CityPrayerTimingRecord[]> => {
    try {
      const response = await alAdhanClient.get<AlAdhanCalendarResponse>(
        `/calendar/${year}/${month}`,
        {
          params: {
            latitude,
            longitude,
            method,
            school,
          },
        },
      );

      const payload = response.data;
      if (
        !payload ||
        payload.code !== 200 ||
        !Array.isArray(payload.data) ||
        payload.data.length === 0
      ) {
        throw new PrayerTimingApiError(
          'Unexpected response from prayer timings service.',
          'BAD_RESPONSE',
        );
      }

      const updatedAt = new Date().toISOString();
      const normalizedCity = cityName.trim();
      const records: CityPrayerTimingRecord[] = [];

      for (const dayEntry of payload.data) {
        const record = transformDayEntry(dayEntry, {
          latitude,
          longitude,
          method,
          school,
          cityName: normalizedCity,
          cacheKey,
          updatedAt,
        });
        if (record) {
          records.push(record);
        }
      }

      if (records.length === 0) {
        throw new PrayerTimingApiError(
          'Prayer timings response contained no valid days.',
          'BAD_RESPONSE',
        );
      }

      return records;
    } catch (error) {
      if (error instanceof PrayerTimingApiError) {
        throw error;
      }
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          throw new PrayerTimingApiError(
            'Prayer timings request timed out. Please try again.',
            'TIMEOUT',
          );
        }
        if (!error.response) {
          throw new PrayerTimingApiError(
            'Unable to reach prayer timings service. Check your internet connection.',
            'NETWORK_ERROR',
          );
        }
        throw new PrayerTimingApiError(
          `Prayer timings service returned an error (${error.response.status}).`,
          'SERVER_ERROR',
        );
      }
      throw new PrayerTimingApiError(
        'Could not load prayer timings. Please try again.',
        'BAD_RESPONSE',
      );
    } finally {
      inFlightRequests.delete(requestKey);
    }
  })();

  inFlightRequests.set(requestKey, request);
  return request;
}

/**
 * Exposed only for unit tests to inspect or reset active request tracking.
 */
export function _getInFlightRequestCount(): number {
  return inFlightRequests.size;
}
