import { LOCATION_CONFIG } from '../constants/locationConfig';
import type { AreaCache } from '../database/areaCacheRepository';
import type { Coordinates } from '../services/locationService';
import { distanceBetweenKm } from './distanceCalculator';

export type CacheDecision = 'reuse' | 'skip' | 'fetch';

export function decideCacheAction(
  movementKm: number | null,
  hasValidCoverage: boolean,
  hasExpiredCoverage: boolean,
): CacheDecision {
  if (hasValidCoverage) return 'reuse';
  if (hasExpiredCoverage) return 'fetch';
  if (movementKm !== null && movementKm < LOCATION_CONFIG.significantMovementKm) {
    return 'skip';
  }
  return 'fetch';
}

export function isLocationAccurate(location: Coordinates): boolean {
  return (
    !Number.isFinite(location.accuracy) ||
    (location.accuracy as number) <= LOCATION_CONFIG.maximumUsefulAccuracyMeters
  );
}

export function isAreaExpired(area: AreaCache, now: number): boolean {
  const fetchedAt = Date.parse(area.last_fetched_at);
  return !Number.isFinite(fetchedAt) || now - fetchedAt >= LOCATION_CONFIG.cacheExpiryMs;
}

export function classifyLocationCoverage(
  areas: AreaCache[],
  location: Coordinates,
  now: number,
): { valid: AreaCache[]; expired: AreaCache[] } {
  const valid: AreaCache[] = [];
  const expired: AreaCache[] = [];
  for (const area of areas) {
    if (area.is_complete !== 1) continue;
    const distance = distanceBetweenKm(location, {
      latitude: area.center_latitude,
      longitude: area.center_longitude,
    });
    if (distance > area.radius) continue;
    if (isAreaExpired(area, now)) expired.push(area);
    else valid.push(area);
  }
  return { valid, expired };
}
