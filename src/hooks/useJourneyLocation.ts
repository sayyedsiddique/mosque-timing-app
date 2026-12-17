import { JOURNEY_CONFIG } from '../constants/locationConfig';
import { getJourneyFix } from '../services/locationService';
import { useEffect, useMemo, useRef, useCallback, useState } from 'react';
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

// Native events continue in the background. Only request extra GPS fixes
// while visible, including on return from a suspended app.
export function useArrivalRecovery(
  paused: boolean,
  onFix: (fix: Fix, manual?: boolean) => string,
) {
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<{ manual: boolean } | null>(null);
  const check = useCallback(
    async (manual = false) => {
      if (!paused || AppState.currentState !== 'active') return;
      if (request.current) {
        if (manual) request.current.manual = true;
        return;
      }
      const current = { manual };
      request.current = current;
      setChecking(true);
      setFailed(false);
      try {
        const fix = await getJourneyFix();
        if (request.current !== current) return;
        const action = onFix(fix, current.manual);
        if (current.manual && action !== 'publish') setFailed(true);
      } catch {
        if (request.current === current) setFailed(true);
      } finally {
        if (request.current === current) {
          request.current = null;
          setChecking(false);
        }
      }
    },
    [paused, onFix],
  );
  useEffect(() => {
    setChecking(false);
    setFailed(false);
    if (!paused) return;
    const resume = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    let retry: ReturnType<typeof setInterval> | undefined;
    const timer = setTimeout(() => {
      check();
      retry = setInterval(
        () => check(),
        JOURNEY_CONFIG.stop.maxGapSeconds * 1000,
      );
    }, JOURNEY_CONFIG.recovery.minutes * 60000);
    return () => {
      request.current = null;
      clearTimeout(timer);
      clearInterval(retry);
      resume.remove();
    };
  }, [paused, check]);
  return useMemo(
    () => ({ check, checking, failed }),
    [check, checking, failed],
  );
}
