/**
 * Astronomical solar noon (solar transit / Zawal) calculation using the
 * NOAA / Jean Meeus solar position equations.
 *
 * Returns the local wall-clock time (HH:MM, 24-hour) at which the Sun reaches
 * its highest point on the local meridian for the given date, coordinates, and
 * IANA timezone. No Dhuhr safety offsets or arbitrary adjustments are applied.
 */

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = 60_000;

function normalizeDegrees(angle: number): number {
  const modded = angle % 360;
  return modded < 0 ? modded + 360 : modded;
}

/**
 * Computes the Julian Day at 00:00 UTC for the given Gregorian calendar date.
 * Algorithm from Jean Meeus, Astronomical Algorithms, Chapter 7.
 */
function julianDayAtMidnightUtc(
  year: number,
  month: number,
  day: number,
): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  );
}

/**
 * Equation of Time (in minutes) at Julian Century `t` (measured from J2000.0).
 * Algorithm from NOAA Global Monitoring Laboratory solar calculator.
 */
function equationOfTimeMinutes(t: number): number {
  const meanLongDeg = normalizeDegrees(
    280.46646 + t * (36000.76983 + t * 0.0003032),
  );
  const meanAnomalyDeg = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);

  const meanObliquitySec =
    21.448 - t * (46.815 + t * (0.00059 - t * 0.001813));
  const meanObliquityDeg = 23 + (26 + meanObliquitySec / 60) / 60;
  const omegaDeg = 125.04 - 1934.136 * t;
  const obliquityDeg =
    meanObliquityDeg + 0.00256 * Math.cos(omegaDeg * DEG_TO_RAD);

  const y = Math.tan((obliquityDeg * DEG_TO_RAD) / 2) ** 2;
  const sin2L0 = Math.sin(2 * meanLongDeg * DEG_TO_RAD);
  const cos2L0 = Math.cos(2 * meanLongDeg * DEG_TO_RAD);
  const sinM = Math.sin(meanAnomalyDeg * DEG_TO_RAD);
  const sin2M = Math.sin(2 * meanAnomalyDeg * DEG_TO_RAD);
  const sin4L0 = Math.sin(4 * meanLongDeg * DEG_TO_RAD);

  const eqTimeRad =
    y * sin2L0 -
    2 * eccentricity * sinM +
    4 * eccentricity * y * sinM * cos2L0 -
    0.5 * y * y * sin4L0 -
    1.25 * eccentricity * eccentricity * sin2M;

  return 4 * eqTimeRad * RAD_TO_DEG;
}

const tzFormatters = new Map<string, Intl.DateTimeFormat>();

function getClockFormatter(timeZone: string): Intl.DateTimeFormat | null {
  const existing = tzFormatters.get(timeZone);
  if (existing) return existing;
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    tzFormatters.set(timeZone, formatter);
    return formatter;
  } catch {
    return null;
  }
}

export type SolarNoonParams = {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  latitude: number;
  longitude: number;
  timeZone: string;
};

/**
 * Returns the exact UTC timestamp (ms since epoch) of astronomical solar noon
 * for the given Gregorian date and longitude.
 */
export function calculateSolarNoonUtcMs(
  year: number,
  month: number,
  day: number,
  latitude: number,
  longitude: number,
): number | null {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  // Verify the calendar date itself does not roll over (e.g. Feb 30).
  const dayUtcMs = Date.UTC(year, month - 1, day);
  const check = new Date(dayUtcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const jd0 = julianDayAtMidnightUtc(year, month, day);
  // Two-pass refinement for sub-second Equation of Time accuracy at transit.
  let solarNoonMinutesUtc =
    720 - 4 * longitude - equationOfTimeMinutes((jd0 - 2451545.0) / 36525.0);

  for (let pass = 0; pass < 2; pass++) {
    const jdTransit = jd0 + solarNoonMinutesUtc / MINUTES_PER_DAY;
    const t = (jdTransit - 2451545.0) / 36525.0;
    solarNoonMinutesUtc = 720 - 4 * longitude - equationOfTimeMinutes(t);
  }

  if (!Number.isFinite(solarNoonMinutesUtc)) {
    return null;
  }

  return dayUtcMs + solarNoonMinutesUtc * MS_PER_MINUTE;
}

/**
 * Calculates local solar noon (Zawal) as "HH:MM" (24-hour) in `timeZone`.
 * Returns null if inputs or timezone are invalid.
 */
export function calculateSolarNoon(params: SolarNoonParams): string | null {
  const { year, month, day, latitude, longitude, timeZone } = params;
  if (!timeZone || typeof timeZone !== 'string') return null;

  const formatter = getClockFormatter(timeZone);
  if (!formatter) return null;

  const utcMs = calculateSolarNoonUtcMs(year, month, day, latitude, longitude);
  if (utcMs === null) return null;

  // Round to the nearest whole minute before converting to local wall clock.
  const roundedDate = new Date(Math.round(utcMs / MS_PER_MINUTE) * MS_PER_MINUTE);
  const parts = formatter.formatToParts(roundedDate);
  const hour = parts.find(p => p.type === 'hour')?.value;
  const minute = parts.find(p => p.type === 'minute')?.value;

  if (!hour || !minute) return null;
  // Normalize "24:xx" edge case produced by some ICU versions.
  const normalizedHour = hour === '24' ? '00' : hour.padStart(2, '0');
  return `${normalizedHour}:${minute.padStart(2, '0')}`;
}
