import { useEffect } from 'react';
import {
  AppState,
  NativeEventEmitter,
  NativeModules,
  Platform,
} from 'react-native';
import type { Fix } from '../utils/journey';

// Start while visible so the OS can continue this user-enabled location session.
export function useJourneyLocation(
  enabled: boolean,
  onFix: (fix: Fix) => void,
  onFailure: () => void,
) {
  useEffect(() => {
    if (!enabled) return;
    const native = NativeModules.JourneyLocation;
    if (!native) {
      onFailure();
      return;
    }
    const events = new NativeEventEmitter(
      Platform.OS === 'ios' ? native : undefined,
    );
    const listener = events.addListener('JourneyFix', value =>
      onFix(value as Fix),
    );
    let alive = true;
    let started = false;
    const start = () => {
      if (AppState.currentState !== 'active') return;
      if (started) {
        if (Platform.OS === 'android') native.resumeFence();
        return;
      }
      started = true;
      native.start().catch(() => {
        if (alive) onFailure();
      });
    };
    const state = AppState.addEventListener('change', start);
    start();
    return () => {
      alive = false;
      state.remove();
      listener.remove();
      if (started) native.stop();
    };
  }, [enabled, onFix, onFailure]);
}
