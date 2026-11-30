import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import {
  clearForegroundLocationWatch,
  Coordinates,
  getCurrentLocation,
  hasLocationPermission,
  watchForegroundLocation,
} from '../services/locationService';

type Props = {
  enabled: boolean;
  onLocation: (location: Coordinates) => void;
  onPermissionMissing: () => void;
  onError: (error: unknown) => void;
};

/** Watches significant movement only while the app is active; no background tracking. */
export function useLocationTracking({
  enabled,
  onLocation,
  onPermissionMissing,
  onError,
}: Props): void {
  const appState = useRef<string | null | undefined>(AppState.currentState);

  useEffect(() => {
    let watchId: number | null = null;
    let alive = true;
    const stopWatch = () => {
      if (watchId !== null) {
        clearForegroundLocationWatch(watchId);
        watchId = null;
      }
    };
    const startWatch = async () => {
      if (!enabled || !alive || AppState.currentState !== 'active' || watchId !== null) return;
      const granted = await hasLocationPermission();
      if (!alive || AppState.currentState !== 'active') return;
      if (!granted) {
        onPermissionMissing();
        return;
      }
      watchId = watchForegroundLocation(onLocation, onError);
    };

    if (enabled) startWatch().catch(onError);
    const subscription = AppState.addEventListener('change', nextState => {
      const previousState = appState.current;
      appState.current = nextState;
      if (nextState !== 'active') {
        stopWatch();
        return;
      }
      if (previousState !== 'active') {
        (async () => {
          const granted = await hasLocationPermission();
          if (!granted) {
            onPermissionMissing();
            return;
          }
          const location = await getCurrentLocation();
          if (alive) {
            onLocation(location);
            startWatch().catch(onError);
          }
        })().catch(onError);
      }
      else startWatch().catch(onError);
    });

    return () => {
      alive = false;
      stopWatch();
      subscription.remove();
    };
  }, [enabled, onError, onLocation, onPermissionMissing]);
}
