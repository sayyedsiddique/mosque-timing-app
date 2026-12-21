import type { Mosque, PrayerTiming } from '../types';
import type { CityPrayerTimingRecord } from '../types/prayerTiming.types';
import {
  localTime,
  prayerMinutes,
  prayersOnDate,
} from './nextJamaat';

export type PrayerSlot = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

const PRAYER_SLOTS: readonly PrayerSlot[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

const MINUTES_PER_DAY = 1440;

/**
 * Astronomical prayer period boundaries for a single calendar date in `timezone`.
 * Derived from the existing CityPrayerTimingRecord (AlAdhan + solar noon).
 */
export type PrayerPeriodMap = {
  /** YYYY-MM-DD in `timezone`. */
  date: string;
  /** IANA timezone string matching `date`. */
  timezone: string;
  fajr?: string;
  sunrise?: string;
  zawal?: string;
  dhuhr?: string;
  asr?: string;
  maghrib?: string;
  isha?: string;
};

export type SmartUpcomingJamaat = {
  prayer: PrayerTiming['prayer'];
  time: string;
  tomorrow: boolean;
  azaan: string;
  /** Calendar date in the selected mosque's timezone (UTC fields hold local Y/M/D). */
  date: Date;
  /** Minutes from midnight in the selected mosque's timezone. */
  minutes: number;
  mosque: Mosque;
};

type SlotBounds = {
  start: number | null;
  end: number | null;
};

/**
 * Converts a CityPrayerTimingRecord to a PrayerPeriodMap for period validation.
 */
export function toPrayerPeriodMap(
  record?: CityPrayerTimingRecord | null,
): PrayerPeriodMap | null {
  if (!record?.date || !record.timezone) return null;
  return {
    date: record.date,
    timezone: record.timezone,
    fajr: record.fajr,
    sunrise: record.sunrise,
    zawal: record.zawal,
    dhuhr: record.dhuhr,
    asr: record.asr,
    maghrib: record.maghrib,
    isha: record.isha,
  };
}

/**
 * Returns a new array sorted by distance ascending without mutating the input.
 * Mosques with invalid/negative distances are placed after finite distances.
 */
export function sortMosquesByDistance(mosques: readonly Mosque[]): Mosque[] {
  return [...mosques].sort((a, b) => {
    const da =
      typeof a.distanceKm === 'number' &&
      Number.isFinite(a.distanceKm) &&
      a.distanceKm >= 0
        ? a.distanceKm
        : Infinity;
    const db =
      typeof b.distanceKm === 'number' &&
      Number.isFinite(b.distanceKm) &&
      b.distanceKm >= 0
        ? b.distanceKm
        : Infinity;
    return da - db;
  });
}

function validMinutes(value?: string | null): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  return prayerMinutes(value);
}

function getSlotBounds(
  slot: PrayerSlot,
  periods: PrayerPeriodMap,
): SlotBounds {
  const fajr = validMinutes(periods.fajr);
  const sunrise = validMinutes(periods.sunrise);
  const dhuhr = validMinutes(periods.dhuhr) ?? validMinutes(periods.zawal);
  const asr = validMinutes(periods.asr);
  const maghrib = validMinutes(periods.maghrib);
  const isha = validMinutes(periods.isha);

  switch (slot) {
    case 'fajr':
      return { start: fajr, end: sunrise };
    case 'dhuhr':
      return { start: dhuhr, end: asr };
    case 'asr':
      return { start: asr, end: maghrib };
    case 'maghrib':
      return { start: maghrib, end: isha };
    case 'isha':
      return { start: isha, end: MINUTES_PER_DAY };
  }
}

function matchesSlot(prayer: PrayerTiming['prayer'], slot: PrayerSlot): boolean {
  if (slot === 'dhuhr') {
    return prayer === 'Dhuhr' || prayer === 'Jummah';
  }
  return prayer.toLowerCase() === slot;
}

function formatJamaatClock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${String(hour % 12 || 12).padStart(2, '0')}:${String(
    minutes % 60,
  ).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

function safeLocalTime(now: Date, timeZone?: string) {
  try {
    return localTime(now, timeZone);
  } catch {
    return null;
  }
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isSamePeriodContext(
  periods: PrayerPeriodMap | null | undefined,
  localDate: Date,
  mosqueTimezone?: string,
): periods is PrayerPeriodMap {
  if (!periods) return false;
  if (isoDate(localDate) !== periods.date) return false;
  if (mosqueTimezone && periods.timezone && mosqueTimezone !== periods.timezone) {
    return false;
  }
  return true;
}

function isSlotExpired(
  slot: PrayerSlot,
  now: Date,
  periods: PrayerPeriodMap | null | undefined,
): boolean {
  if (!periods) return false;
  const nowInPeriodTz = safeLocalTime(now, periods.timezone);
  if (!nowInPeriodTz || isoDate(nowInPeriodTz.date) !== periods.date) {
    return false;
  }
  const { end } = getSlotBounds(slot, periods);
  return end !== null && nowInPeriodTz.minutes >= end;
}

function findEarliestSlotRow(
  mosque: Mosque,
  date: Date,
  slot: PrayerSlot,
  minExclusiveMinutes: number | null,
  bounds: SlotBounds | null,
): { row: PrayerTiming; minutes: number } | null {
  const rows = prayersOnDate(mosque, date);
  let best: { row: PrayerTiming; minutes: number } | null = null;

  for (const row of rows) {
    if (!matchesSlot(row.prayer, slot)) continue;
    const minutes = validMinutes(row.jamaat);
    if (minutes === null) continue;
    // Exact equality with current time counts as started, not upcoming.
    if (minExclusiveMinutes !== null && minutes <= minExclusiveMinutes) continue;
    // Guard against misconfigured Jamaat times outside the valid prayer period.
    if (bounds) {
      if (bounds.start !== null && minutes < bounds.start) continue;
      if (bounds.end !== null && minutes >= bounds.end) continue;
    }
    if (!best || minutes < best.minutes) {
      best = { row, minutes };
    }
  }

  return best;
}

/**
 * Selects the nearest eligible mosque with an upcoming Jamaat following strict priority:
 * 1. Current valid prayer period (skips expired prayers when astronomical periods match).
 * 2. Upcoming Jamaat availability (strictly after current time).
 * 3. Nearest mosque by distance ascending (never prefers a farther mosque for an earlier time).
 * 4. Next prayer slot if no nearby mosque has an eligible upcoming Jamaat for the current prayer.
 *
 * Falls back to tomorrow's earliest valid prayer slot (starting with Fajr) once all of
 * today's eligible prayers have passed. Returns null if no valid upcoming Jamaat exists.
 */
export function selectSmartUpcomingJamaat(
  mosques: readonly Mosque[],
  now: Date,
  prayerPeriods?: PrayerPeriodMap | null,
): SmartUpcomingJamaat | null {
  if (!mosques.length || !(now instanceof Date) || Number.isNaN(now.getTime())) {
    return null;
  }

  const sorted = sortMosquesByDistance(mosques).filter(
    mosque =>
      Array.isArray(mosque.prayerTimings) && mosque.prayerTimings.length > 0,
  );
  if (!sorted.length) return null;

  // Precompute local wall-clock time per mosque once for both today & tomorrow passes.
  const entries = sorted.flatMap(mosque => {
    const local = safeLocalTime(now, mosque.timezone);
    return local ? [{ mosque, local }] : [];
  });
  if (!entries.length) return null;

  // Pass 1: Today's prayers, strictly prayer-first then distance-second.
  for (const slot of PRAYER_SLOTS) {
    if (isSlotExpired(slot, now, prayerPeriods)) continue;

    for (const { mosque, local } of entries) {
      const hasPeriod = isSamePeriodContext(
        prayerPeriods,
        local.date,
        mosque.timezone,
      );
      const bounds = hasPeriod ? getSlotBounds(slot, prayerPeriods) : null;
      // Skip this mosque for the slot if its local period has already ended.
      if (hasPeriod && bounds?.end !== null && local.minutes >= bounds!.end!) {
        continue;
      }

      const match = findEarliestSlotRow(
        mosque,
        local.date,
        slot,
        local.minutes,
        bounds,
      );
      if (match) {
        return {
          prayer: match.row.prayer,
          time: formatJamaatClock(match.minutes),
          tomorrow: false,
          azaan: match.row.azaan ?? '',
          date: local.date,
          minutes: match.minutes,
          mosque,
        };
      }
    }
  }

  // Pass 2: Tomorrow's prayers (starting with Fajr), distance-first within each slot.
  for (const slot of PRAYER_SLOTS) {
    for (const { mosque, local } of entries) {
      const tomorrowDate = new Date(local.date.getTime());
      tomorrowDate.setUTCDate(tomorrowDate.getUTCDate() + 1);

      const match = findEarliestSlotRow(mosque, tomorrowDate, slot, null, null);
      if (match) {
        return {
          prayer: match.row.prayer,
          time: formatJamaatClock(match.minutes),
          tomorrow: true,
          azaan: match.row.azaan ?? '',
          date: tomorrowDate,
          minutes: match.minutes,
          mosque,
        };
      }
    }
  }

  return null;
}

/**
 * Formats distance cleanly for the Home Screen top card:
 * meters under 1 km (e.g. "200 m"), kilometers at 1 km or above (e.g. "1.25 km").
 */
export function formatMosqueDistance(distanceKm?: number | null): string | null {
  if (
    typeof distanceKm !== 'number' ||
    !Number.isFinite(distanceKm) ||
    distanceKm < 0
  ) {
    return null;
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(2)} km`;
}
