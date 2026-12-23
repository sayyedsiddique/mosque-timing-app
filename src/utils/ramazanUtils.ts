import { getLocaleTag } from '../i18n/languages';
import type { Language } from '../types';
import type { RamazanDay } from '../types/ramazan';

export function dateKey(timestamp: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(timestamp);
  const part = (type: string) => parts.find(item => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function formatRamazanDate(
  date: string,
  language: Language,
  weekday = false,
) {
  const options: Intl.DateTimeFormatOptions = {
    timeZone: 'UTC',
    ...(weekday ? { weekday: 'short' } : { month: 'short', day: 'numeric' }),
  };
  try {
    return new Intl.DateTimeFormat(getLocaleTag(language), options).format(
      new Date(`${date}T00:00:00Z`),
    );
  } catch {
    return new Intl.DateTimeFormat('en-GB', options).format(
      new Date(`${date}T00:00:00Z`),
    );
  }
}

export function formatRamazanTime(
  time: number | undefined,
  language: Language,
  timeZone: string,
) {
  if (
    typeof time !== 'number' ||
    !Number.isFinite(time) ||
    Math.abs(time) > 8.64e15
  )
    return '—';
  const options: Intl.DateTimeFormatOptions = {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  };
  try {
    return new Intl.DateTimeFormat(getLocaleTag(language), options).format(time);
  } catch {
    return new Intl.DateTimeFormat('en-GB', options).format(time);
  }
}

export function nextRamazanEvent(days: RamazanDay[], now: number) {
  let previous: number | undefined;
  for (const day of days) {
    for (const kind of ['sehri', 'iftar'] as const) {
      const time = day[kind];
      if (typeof time !== 'number' || !Number.isFinite(time)) continue;
      if (time > now) {
        const seconds = Math.ceil((time - now) / 1000);
        const formatted = [
          Math.floor(seconds / 3600),
          Math.floor(seconds / 60) % 60,
          seconds % 60,
        ]
          .map(value => String(value).padStart(2, '0'))
          .join(' : ');
        return {
          kind,
          formatted,
          progress:
            previous === undefined ? 0 : (now - previous) / (time - previous),
        };
      }
      previous = time;
    }
  }
  return null;
}
