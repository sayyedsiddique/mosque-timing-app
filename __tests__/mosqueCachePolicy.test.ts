import { LOCATION_CONFIG } from '../src/constants/locationConfig';
import {
  classifyLocationCoverage,
  decideCacheAction,
  isLocationAccurate,
} from '../src/utils/cachePolicy';
import { distanceBetweenKm } from '../src/utils/distanceCalculator';
import { fetchNearbyMosques } from '../src/services/dummyMosqueService';
import { Coordinates } from '../src/services/locationService';

const center: Coordinates = { latitude: 40.7128, longitude: -74.006 };
const freshArea = {
  area_id: 'area_test',
  center_latitude: center.latitude,
  center_longitude: center.longitude,
  radius: LOCATION_CONFIG.cacheRadiusKm,
  last_fetched_at: new Date().toISOString(),
  is_complete: 1,
};

describe('mosque cache policy', () => {
  it('calculates Haversine distance in kilometers', () => {
    expect(distanceBetweenKm(center, { latitude: center.latitude, longitude: center.longitude })).toBe(0);
    expect(distanceBetweenKm(center, { latitude: center.latitude + 0.009, longitude: center.longitude })).toBeCloseTo(1, 0);
  });

  it('fetches on first launch when there is no previous location or cache', () => {
    expect(decideCacheAction(null, false, false)).toBe('fetch');
  });

  it('reuses valid geographical coverage after 500 m movement', () => {
    expect(decideCacheAction(0.5, true, false)).toBe('reuse');
  });

  it('reuses a covered area after 2 km movement without fetching', () => {
    expect(decideCacheAction(2, true, false)).toBe('reuse');
  });

  it('fetches after 2 km when no cached area covers the location', () => {
    expect(decideCacheAction(2, false, false)).toBe('fetch');
  });

  it('does not fetch for movement below 2 km when cache coverage is missing', () => {
    expect(decideCacheAction(0.5, false, false)).toBe('skip');
  });

  it('refreshes an expired covering area even when movement is below 2 km', () => {
    expect(decideCacheAction(0.5, false, true)).toBe('fetch');
  });

  it('checks real distance and returns every overlapping valid area', () => {
    const second = {
      ...freshArea,
      area_id: 'area_overlap',
      center_longitude: center.longitude + 0.01,
    };
    const result = classifyLocationCoverage(
      [freshArea, second],
      center,
      Date.now(),
    );
    expect(result.valid.map(area => area.area_id)).toEqual(['area_test', 'area_overlap']);
    expect(result.expired).toHaveLength(0);
  });

  it('classifies expired and incomplete areas as not valid coverage', () => {
    const expired = { ...freshArea, last_fetched_at: new Date(0).toISOString() };
    const incomplete = { ...freshArea, area_id: 'incomplete', is_complete: 0 };
    const result = classifyLocationCoverage([expired, incomplete], center, Date.now());
    expect(result.valid).toHaveLength(0);
    expect(result.expired).toHaveLength(1);
    expect(result.expired[0].area_id).toBe('area_test');
  });

  it('rejects inaccurate location fixes to avoid cache fetches', () => {
    expect(isLocationAccurate({ ...center, accuracy: 100 })).toBe(true);
    expect(isLocationAccurate({ ...center, accuracy: 1500 })).toBe(false);
  });
});

describe('dummy mosque fetch handler', () => {
  it('returns deterministic mosque IDs with every point inside the requested radius', async () => {
    jest.useFakeTimers();
    try {
      const firstPromise = fetchNearbyMosques(center.latitude, center.longitude, 3);
      const secondPromise = fetchNearbyMosques(center.latitude, center.longitude, 3);
      await jest.advanceTimersByTimeAsync(350);
      const [first, second] = await Promise.all([firstPromise, secondPromise]);
      expect(first.length).toBeGreaterThan(0);
      expect(first.map(mosque => mosque.id)).toEqual(second.map(mosque => mosque.id));
      for (const mosque of first) {
        expect(distanceBetweenKm(center, mosque)).toBeLessThanOrEqual(3);
        expect(mosque).toMatchObject({ name: expect.any(String), address: expect.any(String) });
      }
    } finally {
      jest.useRealTimers();
    }
  });
});
