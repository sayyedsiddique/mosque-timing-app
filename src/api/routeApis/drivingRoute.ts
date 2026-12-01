import axios from 'axios';
import NetInfo from '@react-native-community/netinfo';
import type { LatLng } from 'react-native-maps';
import { API_ENDPOINTS } from '../apiEndpoints';
import apiInstance from '../apiInstance';

export function validCoordinates(point?: LatLng | null): point is LatLng {
  return (
    !!point &&
    Number.isFinite(point.latitude) &&
    Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point.longitude) &&
    Math.abs(point.longitude) <= 180
  );
}

function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  function readDelta() {
    let value = 0;
    for (let shift = 0; shift <= 30 && index < encoded.length; shift += 5) {
      const digit = encoded.charCodeAt(index++) - 63;
      if (digit < 0 || digit > 63) break;
      value += (digit % 32) * 2 ** shift;
      if (digit < 32) return value % 2 ? -(value + 1) / 2 : value / 2;
    }
    throw new Error('Invalid route polyline');
  }

  while (index < encoded.length) {
    latitude += readDelta();
    longitude += readDelta();
    const point = { latitude: latitude / 1e5, longitude: longitude / 1e5 };
    if (!validCoordinates(point)) throw new Error('Invalid route coordinate');
    points.push(point);
  }
  return points;
}

type RouteResponse = {
  route: {
    distanceMeters: number;
    duration: string;
    encodedPolyline: string;
  } | null;
};

export class OfflineRouteError extends Error {}
export class RouteEndpointUnavailableError extends Error {}

export async function getDrivingRoute(
  origin: LatLng,
  destination: LatLng,
  signal: AbortSignal,
) {
  const { isConnected, isInternetReachable } = await NetInfo.fetch();
  if (isConnected === false || isInternetReachable === false) {
    throw new OfflineRouteError();
  }
  if (signal.aborted) throw new Error('Route request canceled');
  const { data } = await apiInstance
    .post<RouteResponse>(
      API_ENDPOINTS.MOSQUE.DRIVING_ROUTE,
      { origin, destination },
      { signal },
    )
    .catch(error => {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new RouteEndpointUnavailableError();
      }
      throw error;
    });
  if (data.route === null) return null;

  const { distanceMeters, duration, encodedPolyline } = data.route;
  const durationSeconds = /^\d+(?:\.\d+)?s$/.test(duration)
    ? Number(duration.slice(0, -1))
    : NaN;
  if (
    !Number.isFinite(distanceMeters) ||
    distanceMeters < 0 ||
    !Number.isFinite(durationSeconds) ||
    typeof encodedPolyline !== 'string'
  ) {
    throw new Error('Invalid driving route response');
  }
  const points = decodePolyline(encodedPolyline);
  if (points.length === 0) throw new Error('Empty route polyline');
  return { distanceMeters, durationSeconds, points };
}
