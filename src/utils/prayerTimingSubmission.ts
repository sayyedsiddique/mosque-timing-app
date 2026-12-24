import type {
  Mosque,
  PrayerName,
  PrayerTime,
  UpdateMosquePrayerTimingsPayload,
} from '../types';
import { prayerMinutes } from './nextJamaat';
import type { ExtractedPrayerTiming } from './prayerTimingParser';

export type PrayerTimingFieldError = {
  field: 'azaan' | 'jamaat';
  reason: 'missing' | 'invalid';
};

export type PrayerTimingValidationIssue = {
  prayer: PrayerName;
  errors: PrayerTimingFieldError[];
};

const REQUIRED_PRAYERS: PrayerName[] = [
  'Fajr',
  'Dhuhr',
  'Asr',
  'Maghrib',
  'Isha',
];

export function getPrayerTimingValidationIssues(
  rows: ExtractedPrayerTiming[],
): PrayerTimingValidationIssue[] {
  const byPrayer = new Map(rows.map(row => [row.prayer, row]));
  const issues: PrayerTimingValidationIssue[] = [];

  for (const prayer of REQUIRED_PRAYERS) {
    const row = byPrayer.get(prayer);
    const errors: PrayerTimingFieldError[] = [];
    for (const field of ['azaan', 'jamaat'] as const) {
      const value = row?.[field]?.trim() ?? '';
      if (!value) {
        errors.push({ field, reason: 'missing' });
      } else if (prayerMinutes(value) === null) {
        errors.push({ field, reason: 'invalid' });
      }
    }
    if (errors.length > 0) {
      issues.push({ prayer, errors });
    }
  }

  return issues;
}

function to24Hour(value: string) {
  const total = prayerMinutes(value)!;
  const hour = Math.floor(total / 60);
  const minute = total % 60;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function validatedRow(row?: ExtractedPrayerTiming): PrayerTime | undefined {
  if (
    !row ||
    prayerMinutes(row.azaan) === null ||
    prayerMinutes(row.jamaat) === null
  ) {
    return undefined;
  }
  return {
    azaan: to24Hour(row.azaan),
    jamaat: to24Hour(row.jamaat),
    isAzaanEstimated: row.isAzaanEstimated ?? false,
  };
}

export function buildPrayerTimingPayload(
  mosque: Mosque,
  rows: ExtractedPrayerTiming[],
  now = new Date(),
  source: UpdateMosquePrayerTimingsPayload['source'] = 'OCR',
): UpdateMosquePrayerTimingsPayload | null {
  const byPrayer = new Map(rows.map(row => [row.prayer, row]));
  const fajr = validatedRow(byPrayer.get('Fajr'));
  const dhuhr = validatedRow(byPrayer.get('Dhuhr'));
  const asr = validatedRow(byPrayer.get('Asr'));
  const maghrib = validatedRow(byPrayer.get('Maghrib'));
  const isha = validatedRow(byPrayer.get('Isha'));
  const jummah = validatedRow(byPrayer.get('Jummah'));
  if (!fajr || !dhuhr || !asr || !maghrib || !isha) return null;

  const timezone = mosque.timezone || 'Asia/Kolkata';
  return {
    mosqueId: mosque.mosqueId ?? null,
    placeId: mosque.placeId,
    mosqueName: mosque.name,
    timezone,
    prayerTimes: { fajr, dhuhr, asr, maghrib, isha },
    jummaTimes: jummah ? [{ sequence: 1, ...jummah }] : [],
    effectiveFrom: new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now),
    effectiveUntil: null,
    source,
    imageUrl: null,
    remarks: null,
  };
}
