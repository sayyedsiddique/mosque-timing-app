import type { Mosque, PrayerTiming } from '../types';

type Time = { azaan?: string | null; jamaat?: string | null };
const daily = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
export type PrayerSchedule = {
  timezone?: string;
  effectiveFrom?: string;
  updatedBy?: Mosque['updatedBy'];
  effectiveUntil?: string | null;
  prayerTimes?: Partial<Record<Lowercase<(typeof daily)[number]>, Time>> & {
    jumma?: Time[];
  };
};

const clock = /^([01]?\d|2[0-3]):([0-5]\d)$/;
export function scheduleRows(schedule: PrayerSchedule): PrayerTiming[] {
  const times = schedule.prayerTimes;
  const rows: PrayerTiming[] = [];
  function add(prayer: PrayerTiming['prayer'], time?: Time) {
    if (typeof time?.jamaat === 'string' && clock.test(time.jamaat)) {
      rows.push({ prayer, azaan: time.azaan ?? '', jamaat: time.jamaat });
    }
  }
  for (const prayer of daily) {
    add(prayer, times?.[prayer.toLowerCase() as Lowercase<typeof prayer>]);
  }
  if (Array.isArray(times?.jumma))
    times.jumma.forEach(time => add('Jummah', time));
  return rows;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
export function localTime(now: Date, zone?: string) {
  const key = zone || '';
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone || undefined,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    formatters.set(key, formatter);
  }
  const parts = Object.fromEntries(
    formatter.formatToParts(now).map(p => [p.type, p.value]),
  );
  return {
    date: new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day)),
    minutes: +parts.hour * 60 + +parts.minute,
  };
}

export function prayerMinutes(value: string) {
  const match = value
    ?.trim()
    .match(/^(\d{1,2})\s*([:.])\s*([0-5]\d)(?:\s*(A\.?M\.?|P\.?M\.?))?$/i);
  if (!match) return null;
  const [, hour, , minute, period] = match;
  let hours = Number(hour);
  if (period) {
    if (hours < 1 || hours > 12) return null;
    const isPm = period.toUpperCase().startsWith('P');
    hours = (hours % 12) + (isPm ? 12 : 0);
  } else if (hours > 23) return null;
  return hours * 60 + Number(minute);
}

// The UTC fields represent a calendar date in the mosque's timezone.
export function prayersOnDate(mosque: Mosque, date: Date) {
  const day = date.toISOString().slice(0, 10);
  if (
    (mosque.effectiveFrom && day < mosque.effectiveFrom) ||
    (mosque.effectiveUntil && day > mosque.effectiveUntil)
  )
    return [];
  const hasJummah =
    date.getUTCDay() === 5 &&
    mosque.prayerTimings.some(
      row => row.prayer === 'Jummah' && prayerMinutes(row.jamaat) !== null,
    );
  return mosque.prayerTimings.filter(
    row => row.prayer !== (hasJummah ? 'Dhuhr' : 'Jummah'),
  );
}

// Resolve each wall-clock time separately so a DST change does not shift later reminders.
export function prayerTimestamp(day: Date, minutes: number, zone?: string) {
  const target = day.getTime() + minutes * 60000;
  let time = target;
  for (let attempt = 0; attempt < 3; attempt++) {
    const local = localTime(new Date(time), zone);
    const delta = target - (local.date.getTime() + local.minutes * 60000);
    if (!delta) return time;
    time += delta;
  }
  return null;
}

function findNextJamaat(mosque: Mosque, now: Date) {
  if (!mosque.prayerTimings.length) return null;
  let local;
  try {
    local = localTime(now, mosque.timezone);
  } catch {
    return null;
  }
  for (const tomorrow of [false, true]) {
    let next: PrayerTiming | undefined;
    let earliest = Infinity;
    for (const row of prayersOnDate(mosque, local.date)) {
      const minutes = prayerMinutes(row.jamaat);
      if (
        minutes !== null &&
        (tomorrow || minutes > local.minutes) &&
        minutes < earliest
      ) {
        next = row;
        earliest = minutes;
      }
    }
    if (next) {
      const hour = Math.floor(earliest / 60);
      const time = `${String(hour % 12 || 12).padStart(2, '0')}:${String(
        earliest % 60,
      ).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
      return {
        prayer: next.prayer,
        time,
        tomorrow,
        azaan: next.azaan,
        date: local.date,
        minutes: earliest,
      };
    }
    local.date.setUTCDate(local.date.getUTCDate() + 1);
  }
  return null;
}

export function nextJamaat(mosque: Mosque, now: Date) {
  const result = findNextJamaat(mosque, now);
  if (!result) return null;
  const { prayer, time, tomorrow } = result;
  return { prayer, time, tomorrow };
}

// Nearby results are already sorted by distance.
export function nearestJamaat(mosques: Mosque[], now: Date) {
  for (const mosque of mosques) {
    const jamaat = findNextJamaat(mosque, now);
    if (jamaat) return { ...jamaat, mosque };
  }
  return null;
}

export function formatPrayerTime(value?: string | null) {
  const time = value?.trim();
  if (!time) return '—';
  const minutes = prayerMinutes(time);
  if (minutes === null) return time;
  return formatPrayerMinutes(minutes);
}

export function formatPrayerMinutes(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = String(minutes % 60).padStart(2, '0');
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}
