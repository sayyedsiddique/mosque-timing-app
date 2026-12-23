import { getLocaleTag } from '../i18n/languages';
import type { Language } from '../types';
import type {
  CityPrayerKey,
  CityPrayerTimingRecord,
  PrayerCalculationConfig,
  PrayerTimingDisplayItem,
} from '../types/prayerTiming.types';
import { prayerMinutes } from './nextJamaat';

export const DEFAULT_PRAYER_CALCULATION: PrayerCalculationConfig = {
  /** University of Islamic Sciences, Karachi */
  method: 1,
  /** Hanafi Asr calculation */
  school: 1,
};

/** Maximum distance (km) for reusing cached city-level astronomical timings. */
export const PRAYER_CACHE_MAX_DISTANCE_KM = 15;

/** If city name changes and distance exceeds this threshold, treat as a new city. */
export const PRAYER_CITY_CHANGE_DISTANCE_KM = 5;

export const CITY_PRAYER_DEFINITIONS: ReadonlyArray<{
  key: CityPrayerKey;
  englishName: string;
  arabicUrduName: string;
  sourceField: keyof Pick<
    CityPrayerTimingRecord,
    'fajr' | 'sunrise' | 'zawal' | 'asr' | 'maghrib' | 'isha'
  >;
}> = [
  {
    key: 'subhaSadiq',
    englishName: 'Subha Sadiq',
    arabicUrduName: 'صبح صادق',
    sourceField: 'fajr',
  },
  {
    key: 'tuluAftab',
    englishName: 'Tulu Aftab',
    arabicUrduName: 'طلوع آفتاب',
    sourceField: 'sunrise',
  },
  {
    key: 'zawal',
    englishName: 'Zawal',
    arabicUrduName: 'زوال',
    sourceField: 'zawal',
  },
  {
    key: 'asr',
    englishName: 'Asr',
    arabicUrduName: 'عصر',
    sourceField: 'asr',
  },
  {
    key: 'maghrib',
    englishName: 'Maghrib',
    arabicUrduName: 'مغرب',
    sourceField: 'maghrib',
  },
  {
    key: 'isha',
    englishName: 'Isha',
    arabicUrduName: 'عشاء',
    sourceField: 'isha',
  },
];

export function isValidCoordinates(
  latitude: number | undefined | null,
  longitude: number | undefined | null,
): boolean {
  return (
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Generates a stable location + calculation cache key.
 * Rounding to 2 decimal places (~1.1 km grid) avoids duplicate cache keys from
 * minor GPS jitter while staying highly accurate for astronomical timings.
 */
export function buildPrayerCacheKey(
  latitude: number,
  longitude: number,
  method: number,
  school: number,
): string {
  const latKey = latitude.toFixed(2);
  const lngKey = longitude.toFixed(2);
  return `city_${latKey}_${lngKey}_m${method}_s${school}`;
}

export function buildPrayerRecordId(cacheKey: string, date: string): string {
  return `${cacheKey}_${date}`;
}

export function normalizeCityName(city?: string | null): string {
  return (city ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Strips AlAdhan API timezone suffixes such as "05:33 (IST)" or "18:04 (+05:30)"
 * and returns a normalized 24-hour "HH:MM" string, or "" if invalid.
 */
export function stripApiTimezoneSuffix(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/\s*\([^)]*\)\s*$/, '').trim();
  const match = cleaned.match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/);
  if (!match) return '';
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return '';
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/**
 * Converts a 24-hour or 12-hour time string (with optional API timezone suffix)
 * into structured 12-hour display parts.
 */
export function formatTo12HourParts(raw?: string | null): {
  formattedTime: string;
  period: 'AM' | 'PM' | '';
  displayTime: string;
} {
  if (!raw || typeof raw !== 'string') {
    return { formattedTime: '—', period: '', displayTime: '—' };
  }
  const withoutSuffix = raw.trim().replace(/\s*\([^)]*\)\s*$/, '').trim();
  const minutes = prayerMinutes(withoutSuffix);
  if (minutes === null) {
    return { formattedTime: '—', period: '', displayTime: '—' };
  }
  const hour24 = Math.floor(minutes / 60);
  const minute = String(minutes % 60).padStart(2, '0');
  const hour12 = hour24 % 12 || 12;
  const period: 'AM' | 'PM' = hour24 < 12 ? 'AM' : 'PM';
  const formattedTime = `${hour12}:${minute}`;
  return {
    formattedTime,
    period,
    displayTime: `${formattedTime} ${period}`,
  };
}

/**
 * Parses an AlAdhan gregorian date string ("DD-MM-YYYY") to ISO "YYYY-MM-DD".
 */
export function parseAlAdhanDate(
  ddMmYyyy?: string | null,
): { date: string; year: number; month: number; day: number } | null {
  if (!ddMmYyyy || typeof ddMmYyyy !== 'string') return null;
  const match = ddMmYyyy.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900) {
    return null;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return {
    date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    year,
    month,
    day,
  };
}

/**
 * Returns the calendar date components for `now` in the specified IANA timezone.
 * Falls back to the device's local timezone only if `timeZone` is missing or invalid.
 */
export function getLocalDateParts(
  now: Date,
  timeZone?: string | null,
): { date: string; year: number; month: number; day: number } {
  let formatter: Intl.DateTimeFormat;
  if (timeZone) {
    try {
      formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
    } catch {
      formatter = new Intl.DateTimeFormat('en-GB', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
    }
  } else {
    formatter = new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  }

  const parts = formatter.formatToParts(now);
  const year = Number(parts.find(p => p.type === 'year')?.value);
  const month = Number(parts.find(p => p.type === 'month')?.value);
  const day = Number(parts.find(p => p.type === 'day')?.value);
  return {
    date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    year,
    month,
    day,
  };
}

/**
 * Computes milliseconds until the next local midnight (plus a 2-second buffer)
 * in the specified timezone, so the UI refreshes cleanly when the date changes.
 */
export function msUntilNextLocalMidnight(
  now: Date,
  timeZone?: string | null,
): number {
  let hour = now.getHours();
  let minute = now.getMinutes();
  let second = now.getSeconds();

  if (timeZone) {
    try {
      const formatter = new Intl.DateTimeFormat('en-GB', {
        timeZone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
      const parts = formatter.formatToParts(now);
      const h = Number(parts.find(p => p.type === 'hour')?.value);
      const m = Number(parts.find(p => p.type === 'minute')?.value);
      const s = Number(parts.find(p => p.type === 'second')?.value);
      if (Number.isFinite(h) && Number.isFinite(m) && Number.isFinite(s)) {
        hour = h === 24 ? 0 : h;
        minute = m;
        second = s;
      }
    } catch {
      // Fallback to device local clock components already assigned above.
    }
  }

  const elapsedMs = (hour * 3600 + minute * 60 + second) * 1000 + now.getMilliseconds();
  const remainingMs = 86_400_000 - elapsedMs;
  // Clamp to at least 10 seconds to prevent tight re-scheduling loops.
  return Math.max(10_000, remainingMs + 2_000);
}

/**
 * Formats an ISO date ("YYYY-MM-DD") for compact display in the section header.
 */
export function formatDisplayDate(dateStr: string, language: Language = 'en'): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  const locale = getLocaleTag(language);
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }
}

/**
 * Maps a cached/fetched record to the exact 6 display items in required order.
 */
export function buildPrayerDisplayItems(
  record: CityPrayerTimingRecord | null,
): PrayerTimingDisplayItem[] {
  return CITY_PRAYER_DEFINITIONS.map(def => {
    const rawTime = record ? record[def.sourceField] : '';
    const { formattedTime, period, displayTime } = formatTo12HourParts(rawTime);
    return {
      key: def.key,
      englishName: def.englishName,
      arabicUrduName: def.arabicUrduName,
      rawTime,
      formattedTime,
      period,
      displayTime,
    };
  });
}

/**
 * Formats a concise city + state/area label from reverse geocoding output
 * without duplicating the city name or triggering extra geocoding requests.
 */
export function resolveCityDisplayLabel(
  cityName?: string | null,
  addressLabel?: string | null,
  fallbackCity?: string | null,
): string | null {
  const cleanCity = cityName?.trim() || '';
  const cleanAddress = addressLabel?.trim() || '';

  if (cleanCity && cleanAddress) {
    const parts = cleanAddress
      .split(',')
      .map(part => part.trim())
      .filter(Boolean);
    const cityIndex = parts.findIndex(
      part => part.toLowerCase() === cleanCity.toLowerCase(),
    );
    if (cityIndex >= 0 && parts[cityIndex + 1]) {
      const nextPart = parts[cityIndex + 1].replace(/\s+\d{4,6}$/, '').trim();
      if (nextPart && nextPart.toLowerCase() !== cleanCity.toLowerCase()) {
        return `${cleanCity}, ${nextPart}`;
      }
    }
    return cleanCity;
  }

  if (cleanCity) return cleanCity;
  if (fallbackCity?.trim()) return fallbackCity.trim();
  if (cleanAddress) {
    const parts = cleanAddress
      .split(',')
      .map(part => part.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[parts.length - 2]}, ${parts[parts.length - 1]}`;
    }
    return parts[0] ?? null;
  }
  return null;
}

export function isValidTimezone(timeZone?: string | null): timeZone is string {
  if (!timeZone || typeof timeZone !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

// Track the latest displayed milestone, including sunrise and Zawal.
export function currentTimingKey(
  record: CityPrayerTimingRecord | null | undefined,
  now: Date,
): CityPrayerKey | undefined {
  if (!record || getLocalDateParts(now, record.timezone).date !== record.date) {
    return undefined;
  }
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: isValidTimezone(record.timezone) ? record.timezone : undefined,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  let current: CityPrayerKey | undefined;
  for (const { key, sourceField } of CITY_PRAYER_DEFINITIONS) {
    const start = stripApiTimezoneSuffix(record[sourceField]);
    if (start && start <= time) current = key;
  }
  return current;
}
