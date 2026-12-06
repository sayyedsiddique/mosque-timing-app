import { PrayerName } from '../types';
import { findPrayer, PRAYERS } from './prayerConfig';

export type ExtractedPrayerTiming = {
  prayer: PrayerName;
  azaan: string;
  jamaat: string;
  isAzaanEstimated?: boolean;
};
export type OcrLine = { text: string; top?: number; left?: number };
const TIME_RE = /(?<!\d)(?:0?\d|1\d|2[0-3])\s*[:.]\s*[0-5]\d\s*(?:AM|PM)?\b/gi;
const timesIn = (text: string) =>
  text
    .match(TIME_RE)
    ?.map(x => x.replace(/\s+/g, ' ').replace('.', ':').trim()) ?? [];

/**
 * Subtract `minutes` from a time string (e.g. "5:30 AM", "17:30", "12:10 PM").
 * Returns a formatted string in the same format as the input, handling hour
 * boundaries correctly (wrapping through midnight when needed).
 */
export function subtractMinutes(time: string, minutes: number): string {
  const trimmed = time.trim();
  if (!trimmed) return '';

  // Parse the time components
  const match = trimmed.match(/^(\d{1,2})\s*[:.]?\s*(\d{2})\s*(AM|PM)?$/i);
  if (!match) return trimmed; // Can't parse – return as-is

  let hours = parseInt(match[1], 10);
  let mins = parseInt(match[2], 10);
  const meridiem = match[3]?.toUpperCase();

  // Convert 12-hour to 24-hour for arithmetic
  if (meridiem) {
    if (meridiem === 'PM' && hours !== 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  }

  // Total minutes in the day, subtract, wrap around midnight
  let total = hours * 60 + mins - minutes;
  total = ((total % 1440) + 1440) % 1440; // keep in [0, 1439]

  const newHours = Math.floor(total / 60);
  const newMins = total % 60;

  // Format back in the same style as the input
  if (meridiem) {
    const h12 = newHours === 0 ? 12 : newHours > 12 ? newHours - 12 : newHours;
    const newMeridiem = newHours < 12 ? 'AM' : 'PM';
    return `${h12}:${String(newMins).padStart(2, '0')} ${newMeridiem}`;
  }
  return `${String(newHours).padStart(2, '0')}:${String(newMins).padStart(
    2,
    '0',
  )}`;
}

/** Default Azaan-offset minutes per prayer. Jummah gets 30 min; all others 15 min. */
const AZAAN_OFFSET: Record<PrayerName, number> = {
  Fajr: 15,
  Dhuhr: 15,
  Asr: 15,
  Maghrib: 15,
  Isha: 15,
  Jummah: 30,
};

/**
 * Fill in missing Azaan times on extracted prayer timings.
 *
 * Rules:
 * 1. If the row already has an explicit Azaan time, keep it untouched.
 * 2. If only one time was detected and it was placed in `azaan` (parser
 *    default when no label is found), treat it as the Jamaat time instead,
 *    then compute the Azaan time by subtracting the offset.
 * 3. If Jamaat time is present but Azaan is empty, compute Azaan from Jamaat.
 * 4. Jummah (First Jumma) uses a 30-minute offset; all other prayers use 15.
 */
export function applyAzaanDefaults(
  timings: ExtractedPrayerTiming[],
): ExtractedPrayerTiming[] {
  return timings.map(row => {
    let { azaan, jamaat } = row;
    const offset = AZAAN_OFFSET[row.prayer];

    // Case: parser put a single detected time into `azaan` with no jamaat.
    // Per the requirement, an unlabeled single time should be treated as
    // the Jamaat time, and the Azaan time should be derived from it.
    if (azaan && !jamaat) {
      jamaat = azaan;
      return { ...row, azaan: subtractMinutes(jamaat, offset), jamaat, isAzaanEstimated: true };
    }

    // Case: both are populated – the azaan was explicitly provided; keep it.
    // Case: only jamaat present – compute azaan.
    if (!azaan && jamaat) {
      return { ...row, azaan: subtractMinutes(jamaat, offset), jamaat, isAzaanEstimated: true };
    }

    return { ...row, azaan, jamaat };
  });
}

export function parsePrayerTimings(lines: OcrLine[]): ExtractedPrayerTiming[] {
  const found = new Map<PrayerName, number>();
  lines.forEach((line, i) => {
    const p = findPrayer(line.text);
    if (p && !found.has(p)) found.set(p, i);
  });
  if (found.size === 0) return [];
  const ordered = PRAYERS.map(p => p.name);
  const result = ordered.map(prayer => ({ prayer, azaan: '', jamaat: '' }));
  const used = new Set<string>();
  for (const [prayer, index] of found) {
    const line = lines[index];
    const local = [
      line,
      ...[index - 1, index + 1, index + 2]
        .filter(i => i >= 0 && i < lines.length)
        .map(i => lines[i]),
    ];
    let candidates = local.flatMap(l =>
      timesIn(l.text).map(time => ({
        time,
        offset: local.indexOf(l),
        line: l,
      })),
    );
    candidates = candidates.filter(c => !used.has(`${c.line.text}|${c.time}`));
    // Nearby labels provide stronger evidence than proximity alone.
    const az = local.flatMap(l => {
      const ts = timesIn(l.text);
      return /AZAAN|ADHAN|AZAN/i.test(l.text) ? ts : [];
    })[0];
    const jam = local.flatMap(l => {
      const ts = timesIn(l.text);
      return /JAMAAT|JAMAT|IQAMAH|IQAMA/i.test(l.text) ? ts : [];
    })[0];
    let a = az ?? '',
      j = jam ?? '';
    if (!a && !j && candidates.length >= 2 && candidates[0].offset === 0) {
      a = candidates[0].time;
      j = candidates[1].time;
    } else if (!a && !j && candidates.length === 2) {
      a = candidates[0].time;
      j = candidates[1].time;
    } else if (!a && candidates.length === 1) a = candidates[0].time;
    const target = result.find(x => x.prayer === prayer)!;
    target.azaan = a;
    target.jamaat = j;
    candidates
      .filter(c => c.time === a || c.time === j)
      .forEach(c => used.add(`${c.line.text}|${c.time}`));
  }
  return result;
}

export function getOcrLines(result: any): OcrLine[] {
  const lines: OcrLine[] = [];
  for (const block of result?.blocks ?? [])
    for (const line of block?.lines ?? []) {
      const box = line?.frame ?? line?.boundingBox;
      lines.push({
        text: line?.text ?? '',
        top: box?.y ?? box?.top,
        left: box?.x ?? box?.left,
      });
    }
  if (lines.length) return lines;
  return String(result?.text ?? '')
    .split(/\r?\n/)
    .map(text => ({ text }))
    .filter(x => x.text.trim());
}
