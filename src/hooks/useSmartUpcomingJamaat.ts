import { useEffect, useMemo, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import type { Mosque } from '../types';
import { prayerTimestamp } from '../utils/nextJamaat';
import {
  selectSmartUpcomingJamaat,
  type PrayerPeriodMap,
  type SmartUpcomingJamaat,
} from '../utils/smartUpcomingJamaat';

const BOUNDARY_BUFFER_MS = 50;
// JavaScript timers overflow past 2^31 - 1 ms (~24.8 days).
const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Computes the nearest eligible mosque with an upcoming Jamaat and schedules a
 * single precision timeout at the selected Jamaat's exact timestamp so the card
 * switches immediately when that Jamaat starts (no polling or duplicate intervals).
 */
export function useSmartUpcomingJamaat(
  mosques: readonly Mosque[],
  now: Date,
  prayerPeriods?: PrayerPeriodMap | null,
): SmartUpcomingJamaat | null {
  const [boundaryNow, setBoundaryNow] = useState<Date | null>(null);

  const effectiveNow = useMemo(() => {
    if (boundaryNow && boundaryNow.getTime() > now.getTime()) {
      return boundaryNow;
    }
    return now;
  }, [boundaryNow, now]);

  const selected = useMemo(
    () => selectSmartUpcomingJamaat(mosques, effectiveNow, prayerPeriods),
    [mosques, effectiveNow, prayerPeriods],
  );

  const targetTimestamp = useMemo(() => {
    if (!selected) return null;
    return prayerTimestamp(
      selected.date,
      selected.minutes,
      selected.mosque.timezone,
    );
  }, [selected]);

  useEffect(() => {
    if (targetTimestamp === null) return;

    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      if (timer !== undefined) clearTimeout(timer);
      const delay = targetTimestamp - Date.now() + BOUNDARY_BUFFER_MS;
      if (delay <= 0 || delay > MAX_TIMEOUT_MS) return;
      timer = setTimeout(() => {
        setBoundaryNow(new Date());
      }, delay);
    };

    schedule();

    const subscription = AppState.addEventListener(
      'change',
      (state: AppStateStatus) => {
        if (state === 'active') {
          schedule();
        } else if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
        }
      },
    );

    return () => {
      if (timer !== undefined) clearTimeout(timer);
      subscription.remove();
    };
  }, [targetTimestamp]);

  return selected;
}
