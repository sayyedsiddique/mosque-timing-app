import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { LOCATION_CONFIG } from '../constants/locationConfig';

export type Coordinates = {
  latitude: number;
  longitude: number;
  accuracy?: number;
};
export type LocationFailure = 'permission' | 'services' | 'unavailable';

Geolocation.setRNConfiguration({
  skipPermissionRequests: true,
  authorizationLevel: 'whenInUse',
  enableBackgroundLocationUpdates: false,
});

export async function hasLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    return (
      (await NativeModules.SalahLocationPermission.foregroundPermission()) ===
      'granted'
    );
  }
  const fine = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  const coarse = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  );
  return fine || coarse;
}

export async function requestLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    // Core Location only emits a change callback for a new decision.
    const status =
      await NativeModules.SalahLocationPermission.foregroundPermission();
    if (status !== 'undetermined') return status === 'granted';
    return new Promise(resolve =>
      Geolocation.requestAuthorization(
        () => resolve(true),
        () => resolve(false),
      ),
    );
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    {
      title: 'Location access required',
      message:
        'SalahLink uses your location to show nearby Masjids and relevant prayer information.',
      buttonPositive: 'Continue',
      buttonNegative: 'Not now',
    },
  );
  if (result === PermissionsAndroid.RESULTS.GRANTED) return true;
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) return false;
  // A coarse grant is also sufficient to obtain a valid nearby location.
  return PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  );
}

export function getJourneyFix(): Promise<import('../utils/journey').Fix> {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        const { latitude, longitude, speed, accuracy } = coords;
        if (
          !Number.isFinite(accuracy) ||
          !Number.isFinite(timestamp) ||
          Math.abs(Date.now() - timestamp) > 60000
        ) {
          reject(new Error('No fresh location'));
          return;
        }
        resolve({ latitude, longitude, speed, accuracy, timestamp });
      },
      reject,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

export function getCurrentLocation(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      ({ coords }) => {
        if (
          !Number.isFinite(coords.latitude) ||
          !Number.isFinite(coords.longitude)
        ) {
          reject(
            new Error(
              'Your current location is unavailable. Please try again.',
            ),
          );
          return;
        }
        console.log('coords ', coords);
        resolve({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
        });
      },
      error =>
        reject(Object.assign(new Error(error.message), { code: error.code })),
      // A recent/coarse fix is enough for this demo's nearby list and avoids
      // holding the first screen while GPS hunts for a precise fix.
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 },
    );
  });
}

export function watchForegroundLocation(
  onLocation: (location: Coordinates) => void,
  onError: (error: unknown) => void,
): number {
  return Geolocation.watchPosition(
    ({ coords }) =>
      onLocation({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
      }),
    error =>
      onError(Object.assign(new Error(error.message), { code: error.code })),
    {
      enableHighAccuracy: false,
      distanceFilter: LOCATION_CONFIG.watchDistanceFilterMeters,
      interval: 180000,
      fastestInterval: 120000,
      maximumAge: 120000,
    },
  );
}

export function clearForegroundLocationWatch(watchId: number): void {
  Geolocation.clearWatch(watchId);
}

export function locationFailure(error: unknown): LocationFailure {
  const code = (error as { code?: number })?.code;
  return code === 1 ? 'permission' : code === 2 ? 'services' : 'unavailable';
}
