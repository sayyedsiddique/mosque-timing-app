import { useEffect } from 'react';
import { AppState } from 'react-native';
import { updateMosqueNotifications } from '../services/notificationService';
import type { Mosque } from '../types';

// Undefined means the existing location/list flow is still resolving.
export function useJamaatNotifications(
  source: { mosque: Mosque | null } | undefined,
  permissionAllowed: boolean,
  masterOff = false,
): void {
  useEffect(() => {
    if (!source) return;
    const { mosque } = source;

    let rollover: ReturnType<typeof setTimeout> | undefined;
    const reconcile = () => {
      clearTimeout(rollover);
      updateMosqueNotifications(mosque, masterOff).catch(error => {
        console.warn('[Jamaat] Could not reconcile reminders.', error);
      });
      if (
        mosque &&
        permissionAllowed &&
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
  }, [source, permissionAllowed, masterOff]);
}
