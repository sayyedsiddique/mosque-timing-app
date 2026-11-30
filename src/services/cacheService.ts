import { AreaCache, listCachedAreas } from '../database/areaCacheRepository';
import { getMosquesForAreas, saveAreaSnapshot } from '../database/mosqueRepository';
import type { MosqueSeed } from '../database/mosqueRepository';
import { LOCATION_CONFIG } from '../constants/locationConfig';
import { Coordinates } from './locationService';
import { fetchNearbyMosques } from './dummyMosqueService';
import { distanceBetweenKm } from '../utils/distanceCalculator';
import {
  classifyLocationCoverage,
  decideCacheAction,
  isLocationAccurate,
} from '../utils/cachePolicy';
import { loadLastProcessedLocation, saveLastProcessedLocation } from './storageService';
import { Mosque } from '../types';

export { decideCacheAction } from '../utils/cachePolicy';

export function areaIdForLocation(location: Coordinates): string {
  return `area_${location.latitude.toFixed(3)}_${location.longitude.toFixed(3)}`;
}

async function loadCoveredMosques(
  location: Coordinates,
  areas: AreaCache[],
): Promise<Mosque[]> {
  const areaIds = areas.map(area => area.area_id);
  const mosques = await getMosquesForAreas(areaIds, location);
  console.info(
    `[MosqueCache] ${areaIds.length ? 'Using SQLite' : 'No SQLite coverage'}; ${mosques.length} mosque records.`,
  );
  return mosques;
}

async function processLocation(location: Coordinates): Promise<Mosque[]> {
  if (!isLocationAccurate(location)) {
    console.info(
      `[Location] Ignored inaccurate fix (${Math.round(location.accuracy as number)} m accuracy).`,
    );
    const previous = await loadLastProcessedLocation();
    if (!previous) return [];
    const existingAreas = classifyLocationCoverage(await listCachedAreas(), previous, Date.now());
    return loadCoveredMosques(previous, existingAreas.valid);
  }

  const previous = await loadLastProcessedLocation();
  const movementKm = previous ? distanceBetweenKm(previous, location) : null;
  console.info(
    `[Location] Current ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}; ` +
      `previous ${previous ? `${previous.latitude.toFixed(5)}, ${previous.longitude.toFixed(5)}` : 'none'}; ` +
      `movement ${movementKm === null ? 'first fix' : `${movementKm.toFixed(2)} km`}.`,
  );

  const areas = await listCachedAreas();
  const coverage = classifyLocationCoverage(areas, location, Date.now());
  for (const expired of coverage.expired) {
    console.info(`[MosqueCache] Expired cache area: ${expired.area_id}.`);
  }
  const decision = decideCacheAction(
    movementKm,
    coverage.valid.length > 0,
    coverage.expired.length > 0,
  );
  console.info(
    `[MosqueCache] Coverage ${coverage.valid.length ? 'valid' : coverage.expired.length ? 'expired' : 'missing'}; action ${decision}.`,
  );

  if (decision === 'reuse') {
    const mosques = await loadCoveredMosques(
      location,
      coverage.valid,
    );
    if (movementKm === null || movementKm >= LOCATION_CONFIG.significantMovementKm) {
      await saveLastProcessedLocation(location);
    }
    return mosques;
  }

  if (decision === 'skip') {
    // Keep the previous point as the movement anchor so several small moves
    // eventually add up to the 2 km threshold.
    if (!previous) return [];
    const previousCoverage = classifyLocationCoverage(areas, previous, Date.now());
    return loadCoveredMosques(previous, previousCoverage.valid);
  }

  const areaId = areaIdForLocation(location);
  const radius = LOCATION_CONFIG.cacheRadiusKm;
  console.info(`[MosqueCache] Triggering dummy fetch for ${areaId}.`);
  const fetched: MosqueSeed[] = await fetchNearbyMosques(
    location.latitude,
    location.longitude,
    radius,
  );
  const now = new Date().toISOString();
  await saveAreaSnapshot(
    {
      area_id: areaId,
      center_latitude: location.latitude,
      center_longitude: location.longitude,
      radius,
      last_fetched_at: now,
    },
    fetched,
  );
  await saveLastProcessedLocation(location);
  return loadCoveredMosques(location, [
    {
      area_id: areaId,
      center_latitude: location.latitude,
      center_longitude: location.longitude,
      radius,
      last_fetched_at: now,
      is_complete: 1,
    },
  ]);
}

let activeUpdate: { key: string; promise: Promise<Mosque[]> } | null = null;

export function updateCacheForLocation(location: Coordinates): Promise<Mosque[]> {
  const key = `${location.latitude.toFixed(5)}:${location.longitude.toFixed(5)}`;
  if (activeUpdate) {
    if (activeUpdate.key === key) return activeUpdate.promise;
    return activeUpdate.promise.then(
      () => updateCacheForLocation(location),
      () => updateCacheForLocation(location),
    );
  }

  const promise = processLocation(location).finally(() => {
    if (activeUpdate?.promise === promise) activeUpdate = null;
  });
  activeUpdate = { key, promise };
  return promise;
}

export async function getMosquesAtLastProcessedLocation(): Promise<Mosque[]> {
  const location = await loadLastProcessedLocation();
  if (!location) return [];
  const { valid } = classifyLocationCoverage(await listCachedAreas(), location, Date.now());
  return loadCoveredMosques(location, valid);
}
