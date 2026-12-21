import { getDatabase } from './database';
import type { CityPrayerTimingRecord } from '../types/prayerTiming.types';
import { distanceBetweenKm } from '../utils/distanceCalculator';
import {
  normalizeCityName,
  PRAYER_CACHE_MAX_DISTANCE_KM,
  PRAYER_CITY_CHANGE_DISTANCE_KM,
} from '../utils/prayerTimingUtils';

export type CachedTimingQuery = {
  latitude: number;
  longitude: number;
  date: string;
  calculationMethod: number;
  school: number;
  cityName?: string | null;
  maxDistanceKm?: number;
};

/**
 * Saves a complete month of city prayer timings inside a single SQLite
 * transaction. Uses upsert on both `id` and the unique composite key to prevent
 * duplicate rows.
 */
export async function saveMonthlyPrayerTimings(
  records: CityPrayerTimingRecord[],
): Promise<void> {
  if (records.length === 0) return;
  const db = await getDatabase();

  await db.transaction(async tx => {
    for (const record of records) {
      await tx.executeAsync(
        `INSERT INTO city_prayer_timings (
          id, cacheKey, cityName, latitude, longitude, date, year, month,
          timezone, calculationMethod, school,
          fajr, sunrise, zawal, dhuhr, asr, maghrib, isha, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(cacheKey, date, calculationMethod, school) DO UPDATE SET
          cityName = excluded.cityName,
          latitude = excluded.latitude,
          longitude = excluded.longitude,
          year = excluded.year,
          month = excluded.month,
          timezone = excluded.timezone,
          fajr = excluded.fajr,
          sunrise = excluded.sunrise,
          zawal = excluded.zawal,
          dhuhr = excluded.dhuhr,
          asr = excluded.asr,
          maghrib = excluded.maghrib,
          isha = excluded.isha,
          updatedAt = excluded.updatedAt`,
        [
          record.id,
          record.cacheKey,
          record.cityName,
          record.latitude,
          record.longitude,
          record.date,
          record.year,
          record.month,
          record.timezone,
          record.calculationMethod,
          record.school,
          record.fajr,
          record.sunrise,
          record.zawal,
          record.dhuhr,
          record.asr,
          record.maghrib,
          record.isha,
          record.updatedAt,
        ],
      );
    }
  });
}

function isRecordCompatibleWithLocation(
  row: CityPrayerTimingRecord,
  latitude: number,
  longitude: number,
  normalizedCity: string,
  maxDistanceKm: number,
): { compatible: boolean; distanceKm: number } {
  const distanceKm = distanceBetweenKm(
    { latitude, longitude },
    { latitude: row.latitude, longitude: row.longitude },
  );
  if (distanceKm > maxDistanceKm) {
    return { compatible: false, distanceKm };
  }

  const rowCity = normalizeCityName(row.cityName);
  if (
    normalizedCity &&
    rowCity &&
    normalizedCity !== rowCity &&
    distanceKm > PRAYER_CITY_CHANGE_DISTANCE_KM
  ) {
    // Avoid presenting a neighboring city's cached timings as the current city.
    return { compatible: false, distanceKm };
  }

  return { compatible: true, distanceKm };
}

/**
 * Retrieves the nearest valid cached prayer timing record matching the given
 * date, calculation method, school, and location proximity.
 */
export async function getCachedPrayerTimingForLocation(
  query: CachedTimingQuery,
): Promise<CityPrayerTimingRecord | null> {
  const db = await getDatabase();
  const result = await db.executeAsync<CityPrayerTimingRecord>(
    `SELECT id, cacheKey, cityName, latitude, longitude, date, year, month,
            timezone, calculationMethod, school,
            fajr, sunrise, zawal, dhuhr, asr, maghrib, isha, updatedAt
       FROM city_prayer_timings
      WHERE date = ?
        AND calculationMethod = ?
        AND school = ?`,
    [query.date, query.calculationMethod, query.school],
  );

  const maxDistanceKm = query.maxDistanceKm ?? PRAYER_CACHE_MAX_DISTANCE_KM;
  const normalizedCity = normalizeCityName(query.cityName);

  let best: CityPrayerTimingRecord | null = null;
  let bestDistance = Infinity;

  for (const row of result.rows._array) {
    const check = isRecordCompatibleWithLocation(
      row,
      query.latitude,
      query.longitude,
      normalizedCity,
      maxDistanceKm,
    );
    if (check.compatible && check.distanceKm < bestDistance) {
      best = row;
      bestDistance = check.distanceKm;
    }
  }

  return best;
}

/**
 * Returns the timezone of the most recent compatible cached entry for the
 * given location so date calculations stay anchored to the location's timezone
 * even when the month has rolled over offline.
 */
export async function getLatestKnownTimezoneForLocation(
  latitude: number,
  longitude: number,
  cityName?: string | null,
  maxDistanceKm: number = PRAYER_CACHE_MAX_DISTANCE_KM,
): Promise<string | null> {
  const db = await getDatabase();
  const result = await db.executeAsync<
    Pick<
      CityPrayerTimingRecord,
      'latitude' | 'longitude' | 'cityName' | 'timezone' | 'updatedAt'
    >
  >(
    `SELECT latitude, longitude, cityName, timezone, updatedAt
       FROM city_prayer_timings
      ORDER BY updatedAt DESC
      LIMIT 50`,
  );

  const normalizedCity = normalizeCityName(cityName);
  let bestTz: string | null = null;
  let bestDistance = Infinity;

  for (const row of result.rows._array) {
    if (!row.timezone) continue;
    const distanceKm = distanceBetweenKm(
      { latitude, longitude },
      { latitude: row.latitude, longitude: row.longitude },
    );
    if (distanceKm > maxDistanceKm) continue;
    const rowCity = normalizeCityName(row.cityName);
    if (
      normalizedCity &&
      rowCity &&
      normalizedCity !== rowCity &&
      distanceKm > PRAYER_CITY_CHANGE_DISTANCE_KM
    ) {
      continue;
    }
    if (distanceKm < bestDistance) {
      bestDistance = distanceKm;
      bestTz = row.timezone;
    }
  }

  return bestTz;
}

/**
 * Checks how many day records exist in SQLite for a given cache key & month.
 */
export async function getCachedMonthCount(
  cacheKey: string,
  year: number,
  month: number,
  calculationMethod: number,
  school: number,
): Promise<number> {
  const db = await getDatabase();
  const result = await db.executeAsync<{ count: number }>(
    `SELECT COUNT(*) AS count
       FROM city_prayer_timings
      WHERE cacheKey = ?
        AND year = ?
        AND month = ?
        AND calculationMethod = ?
        AND school = ?`,
    [cacheKey, year, month, calculationMethod, school],
  );
  return Number(result.rows.item(0)?.count ?? 0);
}

/**
 * Optional maintenance helper to prune entries older than `beforeDate` (YYYY-MM-DD).
 */
export async function deletePrayerTimingsBefore(
  beforeDate: string,
): Promise<void> {
  const db = await getDatabase();
  await db.executeAsync('DELETE FROM city_prayer_timings WHERE date < ?', [
    beforeDate,
  ]);
}
