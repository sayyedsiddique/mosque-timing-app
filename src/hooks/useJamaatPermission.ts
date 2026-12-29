import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import {
  getJamaatPermission,
  openJamaatPermissionSettings,
  requestJamaatPermission,
  type JamaatPermission,
} from '../services/notificationService';

import type { JamaatAlarmSettings } from '../utils/jamaatSettings';

export function useJamaatPermission(
  enabled: boolean,
  config: JamaatAlarmSettings,
) {
  const [permission, setPermission] = useState<
    JamaatPermission | 'checking' | 'unavailable'
  >('checking');

  const prompted = useRef(false);
  const readRevision = useRef(0);

  const readPermission = useCallback(
    async (prompt: boolean) => {
      const revision = ++readRevision.current;
      try {
        let result = await getJamaatPermission(config);
        if (revision !== readRevision.current) return;
        if (prompt && !prompted.current) {
          prompted.current = true;
          if (result === 'requestable') {
            result = await requestJamaatPermission(config);
          } else if (result === 'blocked') {
            Alert.alert(
              'Enable notifications?',
              'Allow notifications in phone settings to receive Jamaat reminders.',
              [
                { text: 'Not now', style: 'cancel' },
                {
                  text: 'Open settings',
                  onPress: () => {
                    openJamaatPermissionSettings('blocked').catch(() =>
                      setPermission('unavailable'),
                    );
                  },
                },
              ],
            );
          }
        }
        if (revision === readRevision.current) setPermission(result);
      } catch (error) {
        if (revision === readRevision.current) setPermission('unavailable');
        console.warn(
          '[Jamaat] Could not check notification permission.',
          error,
        );
      }
    },
    [config],
  );

  useEffect(() => {
    const check = () => {
      readPermission(
        enabled &&
          (AppState.currentState === 'active' || AppState.currentState == null),
      );
    };
    check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [enabled, readPermission]);

  const managePermission = useCallback(async () => {
    if (permission === 'checking') return;
    if (permission === 'requestable' || permission === 'unavailable') {
      if (permission === 'requestable') prompted.current = false;
      await readPermission(permission === 'requestable');
      return;
    }
    try {
      await openJamaatPermissionSettings(permission);
    } catch (error) {
      setPermission('unavailable');
      console.warn('[Jamaat] Could not open notification settings.', error);
    }
  }, [permission, readPermission]);

  return { permission, managePermission };
}
