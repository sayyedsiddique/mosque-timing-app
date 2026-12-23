import { useEffect } from 'react';
import { AppState } from 'react-native';
import {
  updateMosqueNotifications,
  type JamaatPermission,
} from '../services/notificationService';
import type { JamaatAlarmSettings } from '../utils/jamaatSettings';
import type { Mosque } from '../types';

// Undefined means the existing location/list flow is still resolving.
export function useJamaatNotifications(
  source: { mosque: Mosque | null } | undefined,
  permission: JamaatPermission | 'checking' | 'unavailable',
  masterOff = false,
  alarmSettings?: JamaatAlarmSettings,
): void {
  const soundEnabled = alarmSettings?.soundEnabled;
  const vibrationEnabled = alarmSettings?.vibrationEnabled;
  const silentModeAlarmEnabled = alarmSettings?.silentModeAlarmEnabled;
  const durationSeconds = alarmSettings?.durationSeconds;
  const leadMinutes = alarmSettings?.leadMinutes;
  const criticalAlertsEnabled = alarmSettings?.criticalAlertsEnabled;

  useEffect(() => {
    if (!source) return;
    const { mosque } = source;
    const config =
      soundEnabled !== undefined &&
      vibrationEnabled !== undefined &&
      silentModeAlarmEnabled !== undefined &&
      durationSeconds !== undefined &&
      leadMinutes !== undefined &&
      criticalAlertsEnabled !== undefined
        ? {
            soundEnabled,
            vibrationEnabled,
            silentModeAlarmEnabled,
            durationSeconds,
            leadMinutes,
            criticalAlertsEnabled,
          }
        : undefined;

    let rollover: ReturnType<typeof setTimeout> | undefined;
    const reconcile = () => {
      clearTimeout(rollover);
      updateMosqueNotifications(mosque, masterOff, config).catch(error => {
        console.warn('[Jamaat] Could not reconcile reminders.', error);
      });
      if (
        mosque &&
        (permission === 'allowed' || permission === 'exact-alarm') &&
        (AppState.currentState == null || AppState.currentState === 'active')
      ) {
        const tomorrow = new Date();
        tomorrow.setHours(24, 0, 1, 0);
        rollover = setTimeout(reconcile, tomorrow.getTime() - Date.now());
      }
    };

    reconcile();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') reconcile();
      else clearTimeout(rollover);
    });
    return () => {
      clearTimeout(rollover);
      subscription.remove();
    };
  }, [
    source,
    permission,
    masterOff,
    soundEnabled,
    vibrationEnabled,
    silentModeAlarmEnabled,
    durationSeconds,
    leadMinutes,
    criticalAlertsEnabled,
  ]);
}
