// Pure helper for the schedule service. Input is the authoritative active
// schedule keyed by stable prayer/occurrence ID, never the user's submission.
import { formatPrayerTime, prayerMinutes } from '../src/utils/nextJamaat';

type Value = string | null | { sunsetOffsetMinutes: number };
type Row = { label: string; azaan?: Value; jamaat?: Value };
type Schedule = Record<string, Row>;
type Metadata = {
  eventId: string;
  placeId: string;
  mosqueName: string;
  timezone: string;
  scheduleVersion: number;
  updatedAt: string;
};

function canonical(value?: Value) {
  if (value == null || value === '') return null;
  if (typeof value === 'object') {
    if (!Number.isSafeInteger(value.sunsetOffsetMinutes))
      throw new Error('Invalid offset');
    return 'sunset:' + value.sunsetOffsetMinutes;
  }
  const minutes = prayerMinutes(value);
  if (minutes === null) throw new Error('Invalid schedule time');
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') +
    ':' +
    String(minutes % 60).padStart(2, '0')
  );
}

export function timingEvent(
  previous: Schedule | null,
  current: Schedule,
  meta: Metadata,
) {
  if (!previous || !Object.keys(previous).length) return null;
  const changes = [];
  for (const prayerName of new Set([
    ...Object.keys(previous),
    ...Object.keys(current),
  ])) {
    for (const timingType of ['azaan', 'jamaat'] as const) {
      const oldTime = canonical(previous[prayerName]?.[timingType]);
      const newTime = canonical(current[prayerName]?.[timingType]);
      if (oldTime !== newTime)
        changes.push({ prayerName, timingType, oldTime, newTime });
    }
  }
  if (!changes.length) return null;
  const { oldTime, newTime, timingType, prayerName } = changes[0];
  const kind = timingType === 'azaan' ? 'Azaan' : 'Jamaat';
  const single =
    changes.length === 1 &&
    oldTime &&
    newTime &&
    !oldTime.startsWith('sunset:') &&
    !newTime.startsWith('sunset:');
  const title = single ? kind + ' Timing Updated' : 'Prayer Timings Updated';
  const body = single
    ? `${current[prayerName].label} ${kind} timing at ${
        meta.mosqueName
      } has changed from ${formatPrayerTime(oldTime)} to ${formatPrayerTime(
        newTime,
      )}.`
    : `Prayer timings at ${meta.mosqueName} have been updated. Tap to view the latest schedule.`;
  return {
    type: 'MOSQUE_TIMING_UPDATED',
    eventId: meta.eventId,
    placeId: meta.placeId,
    mosqueName: meta.mosqueName,
    timezone: meta.timezone,
    updatedAt: meta.updatedAt,
    scheduleVersion: String(meta.scheduleVersion),
    changes: JSON.stringify(changes),
    title,
    body,
  };
}
