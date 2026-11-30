jest.mock('../src/database/areaCacheRepository', () => ({
  listCachedAreas: jest.fn(),
}));
jest.mock('../src/database/mosqueRepository', () => ({
  getMosquesForAreas: jest.fn(),
  saveAreaSnapshot: jest.fn(),
}));
jest.mock('../src/services/dummyMosqueService', () => ({
  fetchNearbyMosques: jest.fn(),
}));

import { updateCacheForLocation } from '../src/services/cacheService';
import AsyncStorage from '@react-native-async-storage/async-storage';

const areaCacheRepository = jest.requireMock('../src/database/areaCacheRepository');
const mosqueRepository = jest.requireMock('../src/database/mosqueRepository');
const dummyMosqueService = jest.requireMock('../src/services/dummyMosqueService');

describe('cache update deduplication', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    areaCacheRepository.listCachedAreas.mockResolvedValue([]);
    mosqueRepository.getMosquesForAreas.mockResolvedValue([]);
    mosqueRepository.saveAreaSnapshot.mockResolvedValue(undefined);
    dummyMosqueService.fetchNearbyMosques.mockResolvedValue([
      {
        id: 'demo_one',
        name: 'Masjid Al-Noor',
        latitude: 40.7128,
        longitude: -74.006,
        address: 'Demo location',
      },
    ]);
  });

  it('shares concurrent updates for the same fix and fetches only once', async () => {
    const location = { latitude: 40.7128, longitude: -74.006, accuracy: 20 };
    const results = await Promise.all([
      updateCacheForLocation(location),
      updateCacheForLocation(location),
      updateCacheForLocation(location),
    ]);

    expect(dummyMosqueService.fetchNearbyMosques).toHaveBeenCalledTimes(1);
    expect(mosqueRepository.saveAreaSnapshot).toHaveBeenCalledTimes(1);
    expect(results).toEqual([[], [], []]);
  });
});
