import type { Coordinates } from '../services/locationService';
import { JOURNEY_CONFIG as config } from '../constants/locationConfig';
import { distanceBetweenKm } from './distanceCalculator';

export type Fix = Coordinates & { timestamp: number; speed?: number | null };
const metres = (a: Coordinates, b: Coordinates) =>
  distanceBetweenKm(a, b) * 1000;

export function journeyMode(kmh: number) {
  if (kmh <= config.walking.maxKmh) return 'walking';
  if (kmh <= config.local.maxKmh) return 'local';
  return 'high';
}

type Mode = ReturnType<typeof journeyMode>;
export type Fence = {
  mode: Mode;
  checkingStop: boolean;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  intervalSeconds: number;
};

// The OS exit event requests a fresh fix. Checking distance here too covers
// delayed OS events and devices without background geofence permission.
export function createJourneyTracker(setFence?: (fence: Fence) => void) {
  let previous: Fix | undefined;
  let stop: Fix | undefined;
  let fence: Fence | undefined;
  let travelling = false;
  return (fix: Fix, now = Date.now()) => {
    const accuracy = fix.accuracy ?? 0;
    if (
      ![fix.latitude, fix.longitude, fix.timestamp, accuracy].every(
        Number.isFinite,
      ) ||
      accuracy < 0 ||
      accuracy > config.maxAccuracyMeters ||
      Math.abs(now - fix.timestamp) > 60000 ||
      (previous && previous.timestamp >= fix.timestamp)
    )
      return 'wait';

    const elapsed = previous ? fix.timestamp - previous.timestamp : Infinity;
    const distance = previous ? metres(previous, fix) : 0;
    const inferred =
      elapsed >= 5000 && distance > accuracy + (previous?.accuracy ?? 0)
        ? (distance * 3600) / elapsed
        : 0;
    const mode = journeyMode(
      fix.speed != null && fix.speed >= 0 ? fix.speed * 3.6 : inferred,
    );
    previous = fix;

    const exit = fence && metres(fence, fix) >= fence.radiusMeters;
    const changed = !fence || fence.mode !== mode;
    const wasTravelling = travelling;
    if (mode !== 'walking') {
      travelling = true;
      stop = undefined;
    } else if (travelling) {
      if (accuracy > config.stop.radiusMeters) {
        stop = undefined;
      } else if (
        !stop ||
        elapsed > config.stop.maxGapSeconds * 1000 ||
        metres(stop, fix) > config.stop.radiusMeters
      )
        stop = fix;
      if (
        stop &&
        fix.timestamp - stop.timestamp >= config.stop.minutes * 60000
      ) {
        travelling = false;
        stop = undefined;
      }
    }

    const arrived = wasTravelling && !travelling;
    const checkingStop = travelling && mode === 'walking';
    const intervalSeconds = checkingStop
      ? config.stop.intervalSeconds
      : config[mode].intervalSeconds;
    if (
      changed ||
      exit ||
      arrived ||
      intervalSeconds !== fence?.intervalSeconds
    ) {
      fence = {
        mode,
        checkingStop,
        latitude: fix.latitude,
        longitude: fix.longitude,
        radiusMeters: config[mode].radiusMeters,
        intervalSeconds,
      };
      setFence?.(fence);
    }
    if (travelling) {
      if (!wasTravelling) return 'pause';
      if (mode === 'local' && exit && !changed) return 'local';
      if (changed) return 'pause';
      return 'wait';
    }
    return changed || exit || arrived ? 'publish' : 'wait';
  };
}
