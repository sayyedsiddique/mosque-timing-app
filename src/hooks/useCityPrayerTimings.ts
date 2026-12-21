import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import {
  getCachedPrayerTimingForLocation,
  getLatestKnownTimezoneForLocation,
  saveMonthlyPrayerTimings,
} from '../database/prayerTimingRepository';
import {
  fetchMonthlyPrayerTimings,
  PrayerTimingApiError,
} from '../services/prayerTimingService';
import type { Coordinates } from '../services/locationService';
import type {
  CityPrayerTimingRecord,
  CityPrayerTimingsStatus,
  PrayerCalculationConfig,
  PrayerTimingDisplayItem,
} from '../types/prayerTiming.types';
import { distanceBetweenKm } from '../utils/distanceCalculator';
import {
  buildPrayerDisplayItems,
  DEFAULT_PRAYER_CALCULATION,
  formatDisplayDate,
  getLocalDateParts,
  isValidCoordinates,
  msUntilNextLocalMidnight,
  normalizeCityName,
  PRAYER_CACHE_MAX_DISTANCE_KM,
  PRAYER_CITY_CHANGE_DISTANCE_KM,
  resolveCityDisplayLabel,
} from '../utils/prayerTimingUtils';
import { useApp } from '../store/AppContext';
import { useNetworkStatus } from './useNetworkStatus';

export type UseCityPrayerTimingsOptions = {
  /** Override coordinates (defaults to AppContext `coordinates`). */
  coordinates?: Coordinates | null;
  /** Optional city name from existing reverse geocoding state. */
  cityName?: string | null;
  /** Optional formatted address/area label from existing reverse geocoding state. */
  locationLabel?: string | null;
  /** Optional calculation method & school override. */
  calculationConfig?: Partial<PrayerCalculationConfig>;
};

export type UseCityPrayerTimingsResult = {
  status: CityPrayerTimingsStatus;
  record: CityPrayerTimingRecord | null;
  items: PrayerTimingDisplayItem[];
  displayDate: string;
  cityLabel: string | null;
  error: string | null;
  isOffline: boolean;
  isRefreshing: boolean;
  locationUnavailable: boolean;
  retry: () => void;
};

function isRecordMatchingContext(
  record: CityPrayerTimingRecord | null,
  latitude: number,
  longitude: number,
  method: number,
  school: number,
  cityName?: string | null,
): boolean {
  if (!record) return false;
  if (record.calculationMethod !== method || record.school !== school) {
    return false;
  }
  const distanceKm = distanceBetweenKm(
    { latitude, longitude },
    { latitude: record.latitude, longitude: record.longitude },
  );
  if (distanceKm > PRAYER_CACHE_MAX_DISTANCE_KM) return false;

  const currentCity = normalizeCityName(cityName);
  const cachedCity = normalizeCityName(record.cityName);
  if (
    currentCity &&
    cachedCity &&
    currentCity !== cachedCity &&
    distanceKm > PRAYER_CITY_CHANGE_DISTANCE_KM
  ) {
    return false;
  }
  return true;
}

export function useCityPrayerTimings(
  options: UseCityPrayerTimingsOptions = {},
): UseCityPrayerTimingsResult {
  const { coordinates: appCoordinates, settings, gateState } = useApp();
  const coordinates =
    options.coordinates !== undefined ? options.coordinates : appCoordinates;
  const latitude = coordinates?.latitude;
  const longitude = coordinates?.longitude;
  const hasValidCoords = isValidCoordinates(latitude, longitude);

  const method =
    options.calculationConfig?.method ??
    settings.prayerCalculationMethod ??
    DEFAULT_PRAYER_CALCULATION.method;
  const school =
    options.calculationConfig?.school ??
    settings.prayerSchool ??
    DEFAULT_PRAYER_CALCULATION.school;
  const cityName = options.cityName ?? null;
  const locationLabel = options.locationLabel ?? null;

  const [status, setStatus] = useState<CityPrayerTimingsStatus>('loading');
  const [record, setRecord] = useState<CityPrayerTimingRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dayKeyTick, setDayKeyTick] = useState(0);

  const requestSeqRef = useRef(0);
  const recordRef = useRef<CityPrayerTimingRecord | null>(null);
  const statusRef = useRef<CityPrayerTimingsStatus>(status);
  const knownTimezoneRef = useRef<string | null>(null);

  useEffect(() => {
    recordRef.current = record;
  }, [record]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const loadTimings = useCallback(
    async (opts?: { forceRefresh?: boolean }) => {
      const seq = ++requestSeqRef.current;
      const isActive = () => seq === requestSeqRef.current;

      if (!hasValidCoords || latitude === undefined || longitude === undefined) {
        if (gateState === 'checking') {
          setStatus('loading');
          return;
        }
        setRecord(null);
        setError(null);
        setIsRefreshing(false);
        setStatus('unavailable');
        return;
      }

      const currentMatches = isRecordMatchingContext(
        recordRef.current,
        latitude,
        longitude,
        method,
        school,
        cityName,
      );

      // Never keep showing a previous city's timings while loading a new city.
      if (!currentMatches) {
        setRecord(null);
        setStatus('loading');
      } else if (opts?.forceRefresh) {
        setIsRefreshing(true);
      }

      setError(null);

      try {
        // Resolve the location's timezone from cached data if available so
        // "today" matches the city's local calendar date rather than UTC.
        let activeTimezone = currentMatches
          ? recordRef.current?.timezone || null
          : knownTimezoneRef.current;

        if (!activeTimezone) {
          activeTimezone = await getLatestKnownTimezoneForLocation(
            latitude,
            longitude,
            cityName,
          );
          if (!isActive()) return;
        }

        const now = new Date();
        const targetDate = getLocalDateParts(now, activeTimezone);

        // 1. Always check SQLite cache first unless user explicitly retries after error.
        if (!opts?.forceRefresh) {
          const cached = await getCachedPrayerTimingForLocation({
            latitude,
            longitude,
            date: targetDate.date,
            calculationMethod: method,
            school,
            cityName,
          });
          if (!isActive()) return;

          if (cached) {
            // Re-verify the day using the record's authoritative timezone if different.
            if (cached.timezone && cached.timezone !== activeTimezone) {
              knownTimezoneRef.current = cached.timezone;
              const adjustedDate = getLocalDateParts(now, cached.timezone);
              if (adjustedDate.date !== targetDate.date) {
                const adjustedCached = await getCachedPrayerTimingForLocation({
                  latitude,
                  longitude,
                  date: adjustedDate.date,
                  calculationMethod: method,
                  school,
                  cityName,
                });
                if (!isActive()) return;
                if (adjustedCached) {
                  setRecord(adjustedCached);
                  setStatus('success');
                  setIsRefreshing(false);
                  return;
                }
              } else {
                setRecord(cached);
                setStatus('success');
                setIsRefreshing(false);
                return;
              }
            } else {
              if (cached.timezone) knownTimezoneRef.current = cached.timezone;
              setRecord(cached);
              setStatus('success');
              setIsRefreshing(false);
              return;
            }
          }
        }

        // 2. Cache miss (or explicit refresh) — fetch the complete month from AlAdhan API.
        const monthRecords = await fetchMonthlyPrayerTimings({
          latitude,
          longitude,
          year: targetDate.year,
          month: targetDate.month,
          method,
          school,
          cityName: cityName ?? '',
        });
        if (!isActive()) return;

        // Persist the full month in a single SQLite transaction.
        await saveMonthlyPrayerTimings(monthRecords);
        if (!isActive()) return;

        // Use the authoritative timezone from the API response to pick today's record.
        const apiTimezone = monthRecords[0]?.timezone || activeTimezone;
        if (apiTimezone) knownTimezoneRef.current = apiTimezone;

        const resolvedDate = getLocalDateParts(new Date(), apiTimezone);
        let todayRecord =
          monthRecords.find(item => item.date === resolvedDate.date) ?? null;

        // Handle edge case where API timezone shifts across a month boundary
        // (e.g. device is on Jan 31 UTC but location is already Feb 1).
        if (
          !todayRecord &&
          (resolvedDate.year !== targetDate.year ||
            resolvedDate.month !== targetDate.month)
        ) {
          const nextMonthRecords = await fetchMonthlyPrayerTimings({
            latitude,
            longitude,
            year: resolvedDate.year,
            month: resolvedDate.month,
            method,
            school,
            cityName: cityName ?? '',
          });
          if (!isActive()) return;
          await saveMonthlyPrayerTimings(nextMonthRecords);
          if (!isActive()) return;
          todayRecord =
            nextMonthRecords.find(item => item.date === resolvedDate.date) ??
            null;
        }

        if (todayRecord) {
          setRecord(todayRecord);
          setStatus('success');
        } else {
          setRecord(null);
          setError('Prayer timings for today are unavailable.');
          setStatus('unavailable');
        }
      } catch (err) {
        if (!isActive()) return;

        // Keep showing valid cached data for the SAME city if a manual refresh fails.
        const hasValidCurrent = isRecordMatchingContext(
          recordRef.current,
          latitude,
          longitude,
          method,
          school,
          cityName,
        );
        if (hasValidCurrent && recordRef.current) {
          setStatus('success');
          return;
        }

        const message =
          err instanceof PrayerTimingApiError
            ? err.message
            : 'Unable to load prayer timings. Please try again.';
        setRecord(null);
        setError(message);
        setStatus(
          err instanceof PrayerTimingApiError && err.code === 'NETWORK_ERROR'
            ? 'unavailable'
            : 'error',
        );
      } finally {
        if (isActive()) {
          setIsRefreshing(false);
        }
      }
    },
    [cityName, gateState, hasValidCoords, latitude, longitude, method, school],
  );

  // Use existing network status hook; retry automatically only when data is missing.
  const { isOffline, checkConnection } = useNetworkStatus(() => {
    if (
      hasValidCoords &&
      (statusRef.current === 'error' || statusRef.current === 'unavailable')
    ) {
      loadTimings().catch(() => {});
    }
  });

  // Load whenever location, city, calculation config, or date tick changes.
  useEffect(() => {
    loadTimings().catch(() => {});
  }, [loadTimings, dayKeyTick]);

  // Schedule a single timeout to refresh when the local date rolls past midnight.
  useEffect(() => {
    if (!hasValidCoords) return;
    const tz = record?.timezone || knownTimezoneRef.current;
    const delayMs = msUntilNextLocalMidnight(new Date(), tz);
    const timer = setTimeout(() => {
      setDayKeyTick(tick => tick + 1);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [hasValidCoords, record?.timezone, record?.date, dayKeyTick]);

  // Refresh when the app returns to the foreground if the local date changed.
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState !== 'active' || !hasValidCoords) return;
        const tz = recordRef.current?.timezone || knownTimezoneRef.current;
        const currentDate = getLocalDateParts(new Date(), tz).date;
        if (!recordRef.current || recordRef.current.date !== currentDate) {
          setDayKeyTick(tick => tick + 1);
        }
      },
    );
    return () => subscription.remove();
  }, [hasValidCoords]);

  const retry = useCallback(() => {
    checkConnection()
      .then(() => loadTimings({ forceRefresh: false }))
      .catch(() => loadTimings({ forceRefresh: false }));
  }, [checkConnection, loadTimings]);

  const items = useMemo(() => buildPrayerDisplayItems(record), [record]);

  const activeDate =
    record?.date ??
    getLocalDateParts(new Date(), knownTimezoneRef.current).date;

  const displayDate = useMemo(
    () => formatDisplayDate(activeDate, settings.language),
    [activeDate, settings.language],
  );

  const cityLabel = useMemo(
    () => resolveCityDisplayLabel(cityName, locationLabel, record?.cityName),
    [cityName, locationLabel, record?.cityName],
  );

  return {
    status,
    record,
    items,
    displayDate,
    cityLabel,
    error,
    isOffline,
    isRefreshing,
    locationUnavailable: !hasValidCoords && gateState !== 'checking',
    retry,
  };
}
