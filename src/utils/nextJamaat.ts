import type { Mosque, PrayerTiming } from '../types';

type Time = { azaan?: string | null; jamaat?: string | null };
const daily = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
export type PrayerSchedule = {
  timezone?: string;
  effectiveFrom?: string;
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
function localTime(now: Date, zone?: string) {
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

export function nextJamaat(mosque: Mosque, now: Date) {
  if (!mosque.prayerTimings.length) return null;
  let local;
  try {
    local = localTime(now, mosque.timezone);
  } catch {
    return null;
  }
  for (const tomorrow of [false, true]) {
    const date = local.date.toISOString().slice(0, 10);
    const friday =
      local.date.getUTCDay() === 5 &&
      mosque.prayerTimings.some(
        row => row.prayer === 'Jummah' && clock.test(row.jamaat),
      );
    let next: PrayerTiming | undefined;
    let earliest = Infinity;
    if (
      (!mosque.effectiveFrom || date >= mosque.effectiveFrom) &&
      (!mosque.effectiveUntil || date <= mosque.effectiveUntil)
    ) {
      for (const row of mosque.prayerTimings) {
        if (row.prayer === (friday ? 'Dhuhr' : 'Jummah')) continue;
        const match = clock.exec(row.jamaat);
        if (!match) continue;
        const minutes = +match[1] * 60 + +match[2];
        if ((tomorrow || minutes > local.minutes) && minutes < earliest) {
          next = row;
          earliest = minutes;
        }
      }
    }
    if (next) {
      const hour = Math.floor(earliest / 60);
      const time = `${String(hour % 12 || 12).padStart(
        2,
        '0',
      )}:${next.jamaat.slice(-2)} ${hour >= 12 ? 'PM' : 'AM'}`;
      return { prayer: next.prayer, time, tomorrow };
    }
    local.date.setUTCDate(local.date.getUTCDate() + 1);
  }
  return null;
}
