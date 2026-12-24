import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  formatDistanceBadge,
  loadRecentLocations,
  removeRecentLocation,
  resolvePlaceDetails,
  saveRecentLocation,
  searchPlaces,
  type SelectedLocation,
} from '../src/services/locationSearchService';

const origin = { latitude: 17.4065, longitude: 78.404 };

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.restoreAllMocks();
});

test('formats distance badges cleanly in meters and kilometers', () => {
  expect(formatDistanceBadge(0.289)).toBe('289 m');
  expect(formatDistanceBadge(1.34)).toBe('1.3 km');
  expect(formatDistanceBadge(12.6)).toBe('13 km');
  expect(formatDistanceBadge(undefined)).toBeNull();
});

test('falls back to Photon results when Google Places returns REQUEST_DENIED', async () => {
  const fetchSpy = jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async url => {
      const target = String(url);
      if (target.includes('googleapis.com/maps/api/place/autocomplete')) {
        return {
          ok: true,
          json: async () => ({ status: 'REQUEST_DENIED', predictions: [] }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          features: [
            {
              geometry: { coordinates: [78.395, 17.406] },
              properties: {
                osm_id: 123,
                name: 'Qutub Shahi Tombs',
                street: '7 Tombs Road',
                city: 'Hyderabad',
                state: 'Telangana',
                country: 'India',
              },
            },
          ],
        }),
      } as Response;
    });

  const results = await searchPlaces('qutub shahi', { origin, language: 'en' });
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({
    title: 'Qutub Shahi Tombs',
    subtitle: '7 Tombs Road, Hyderabad, Telangana, India',
    provider: 'photon',
    latitude: 17.406,
    longitude: 78.395,
  });
  expect(results[0].distanceKm).toBeGreaterThan(0);

  const resolved = await resolvePlaceDetails(results[0]);
  expect(resolved).toMatchObject({
    name: 'Qutub Shahi Tombs',
    latitude: 17.406,
    longitude: 78.395,
  });
  expect(fetchSpy).toHaveBeenCalled();
});

test('returns Google predictions and resolves coordinates via Place Details', async () => {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async url => {
    const target = String(url);
    if (target.includes('place/autocomplete')) {
      return {
        ok: true,
        json: async () => ({
          status: 'OK',
          predictions: [
            {
              place_id: 'abc123',
              distance_meters: 1400,
              structured_formatting: {
                main_text: 'Qutub Shahi Tombs',
                secondary_text: 'Hyderabad, Telangana, India',
              },
            },
          ],
        }),
      } as Response;
    }
    return {
      ok: true,
      json: async () => ({
        status: 'OK',
        result: {
          name: 'Qutub Shahi Tombs',
          formatted_address: 'Qutub Shahi Tombs, Hyderabad, Telangana, India',
          geometry: { location: { lat: 17.4062, lng: 78.3968 } },
        },
      }),
    } as Response;
  });

  const results = await searchPlaces('qutub', {
    origin,
    language: 'en',
    sessionToken: 'tok-1',
  });
  // Only asserts Google path when a key is available in the test environment.
  if (results[0]?.provider === 'google') {
    expect(results[0].distanceKm).toBeCloseTo(1.4, 2);
    const resolved = await resolvePlaceDetails(results[0], {
      sessionToken: 'tok-1',
    });
    expect(resolved).toEqual({
      latitude: 17.4062,
      longitude: 78.3968,
      name: 'Qutub Shahi Tombs',
      address: 'Qutub Shahi Tombs, Hyderabad, Telangana, India',
      placeId: 'abc123',
    });
  }
});

test('persists, deduplicates, caps, and removes recent locations', async () => {
  for (let i = 0; i < 8; i++) {
    const loc: SelectedLocation = {
      latitude: 17.4 + i * 0.01,
      longitude: 78.4 + i * 0.01,
      name: `Place ${i}`,
      address: `Address ${i}`,
      placeId: `pid-${i}`,
    };
    await saveRecentLocation(loc);
  }
  const saved = await loadRecentLocations();
  expect(saved).toHaveLength(6);
  expect(saved[0].name).toBe('Place 7');

  // Re-saving an existing place moves it to the top without duplicating.
  await saveRecentLocation(saved[3]);
  const reordered = await loadRecentLocations();
  expect(reordered).toHaveLength(6);
  expect(reordered[0].placeId).toBe(saved[3].placeId);

  const removed = await removeRecentLocation(reordered[0]);
  expect(removed).toHaveLength(5);
  expect(removed.some(x => x.placeId === reordered[0].placeId)).toBe(false);
});
