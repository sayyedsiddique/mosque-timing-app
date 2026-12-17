export const LOCATION_CONFIG = {
  cacheRadiusKm: 3,
  cacheExpiryMs: 24 * 60 * 60 * 1000,
  significantMovementKm: 2,
  maximumUsefulAccuracyMeters: 1000,
  watchDistanceFilterMeters: 1000,
} as const;

// Speed bands include their upper limit. Radii are in metres, intervals in seconds.
// Keep travel intervals below maxGapSeconds so stops can be verified inside a fence.
export const JOURNEY_CONFIG = {
  walking: { maxKmh: 6, radiusMeters: 500, intervalSeconds: 90 },
  local: { maxKmh: 25, radiusMeters: 2000, intervalSeconds: 60 },
  high: { radiusMeters: 10000, intervalSeconds: 90 },
  stop: {
    minutes: 5,
    radiusMeters: 75,
    intervalSeconds: 45,
    maxGapSeconds: 120,
  },
  recovery: { minutes: 10, maxAccuracyMeters: 200, maxGapSeconds: 180 },
  maxAccuracyMeters: 100,
} as const;
