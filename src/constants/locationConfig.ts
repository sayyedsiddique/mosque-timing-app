export const LOCATION_CONFIG = {
  cacheRadiusKm: 3,
  cacheExpiryMs: 24 * 60 * 60 * 1000,
  significantMovementKm: 2,
  maximumUsefulAccuracyMeters: 1000,
  watchDistanceFilterMeters: 1000,
} as const;
