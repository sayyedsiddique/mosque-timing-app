import { useQuery, type QueryClient } from '@tanstack/react-query';
import { getNearbyMosques } from '../api/mosqueApis/mosqueApis';
import type { Coordinates } from '../services/locationService';
import { ReactQueryKeys } from '../utils/constantData';
import type { Mosque } from '../types';

const byDistance = (rows: Mosque[]) =>
  [...rows].sort((a, b) => a.distanceKm - b.distanceKm);

export function useNearbyMosques(
  location: Coordinates | null,
  radiusKm: number,
  client?: QueryClient,
) {
  const { latitude, longitude } = location ?? {};
  return useQuery(
    {
      queryKey: [
        ReactQueryKeys.getNearbyMosques,
        latitude,
        longitude,
        radiusKm,
      ],
      enabled: Number.isFinite(latitude) && Number.isFinite(longitude),
      queryFn: ({ signal }) => {
        if (!location) throw new Error('Current location is unavailable.');
        return getNearbyMosques(
          {
            lat: location.latitude,
            lng: location.longitude,
            radiusKm,
            discover: true,
          },
          signal,
        );
      },
      select: byDistance,
    },
    client,
  );
}
