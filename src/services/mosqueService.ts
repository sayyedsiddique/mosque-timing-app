import { DUMMY_MOSQUES } from '../data/dummyMosques';
import { Mosque } from '../types';
import { loadMosqueTimings, saveMosqueTimings } from './storageService';
import { Coordinates } from './locationService';
import {
  getMosquesAtLastProcessedLocation,
  updateCacheForLocation,
} from './cacheService';
import { getMosqueById } from '../database/mosqueRepository';

export async function getNearbyMosques(
  radiusKm: number,
  location?: Coordinates,
): Promise<Mosque[]> {
  const cached = location
    ? await updateCacheForLocation(location)
    : await getMosquesAtLastProcessedLocation();
  const overrides = await loadMosqueTimings();
  return cached
    .filter(mosque => mosque.distanceKm <= radiusKm)
    .map(mosque =>
      overrides[mosque.placeId]
        ? { ...mosque, ...overrides[mosque.placeId], timingAvailable: true }
        : mosque,
    );
}

export async function getMosqueDetails(
  placeId: string,
): Promise<Mosque | undefined> {
  const mosque = (await getMosqueById(placeId)) ?? DUMMY_MOSQUES.find(m => m.placeId === placeId);
  if (!mosque) return undefined;
  const override = (await loadMosqueTimings())[placeId];
  return override ? { ...mosque, ...override, timingAvailable: true } : mosque;
}

export async function updateMosquePrayerTimings(
  placeId: string,
  prayerTimings: Mosque['prayerTimings'],
): Promise<Mosque> {
  const mosque = await getMosqueDetails(placeId);
  if (!mosque) throw new Error('Mosque not found.');
  await saveMosqueTimings(placeId, prayerTimings);
  return {
    ...mosque,
    prayerTimings,
    lastUpdated: new Date().toISOString(),
    timingAvailable: true,
  };
}
