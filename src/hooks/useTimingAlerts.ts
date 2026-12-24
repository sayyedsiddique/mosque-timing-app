import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { openTiming } from '../services/notificationInbox';
import {
  getInitialNotification,
  onNotificationOpenedApp,
  onMessage,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import type { JamaatPermission } from '../services/notificationService';
import type { AppSettings, Mosque } from '../types';
import {
  messagingClient,
  receiveTiming,
  refreshTimings,
  rememberNearby,
  syncAlerts,
} from '../services/timingAlerts';
import { useNetworkStatus } from './useNetworkStatus';

export function useTimingAlerts(
  ready: boolean,
  settings: AppSettings,
  ids: string[],
  permission: JamaatPermission | 'checking' | 'unavailable',
  rows: Mosque[] | null | undefined,
  account?: string,
) {
  const [revision, bump] = useState(0);
  const resume = () => {
    bump(v => v + 1);
    refreshTimings().catch(() => {});
  };
  useNetworkStatus(resume);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') resume();
    });
    const client = messagingClient();
    const stopOpen = client && onNotificationOpenedApp(client, openTiming);
    if (client)
      getInitialNotification(client)
        .then(openTiming)
        .catch(() => {});
    const stopMessage =
      client && onMessage(client, message => receiveTiming(message));
    const stopRefresh =
      client && onTokenRefresh(client, () => bump(v => v + 1));
    return () => {
      sub.remove();
      stopOpen?.();
      stopMessage?.();
      stopRefresh?.();
    };
  }, []);
  useEffect(() => {
    if (ready && rows !== undefined) rememberNearby(rows).catch(() => {});
  }, [ready, rows]);
  const enabled =
    settings.notificationsEnabled && settings.timingAlertsEnabled !== false;
  useEffect(() => {
    if (!ready || permission === 'checking') return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let delay = 10000;
    const attempt = () =>
      syncAlerts(ids, enabled).catch(() => {
        if (cancelled) return;
        timer = setTimeout(attempt, delay);
        delay = Math.min(delay * 2, 900000);
      });
    attempt();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ids, enabled, permission, ready, revision, account]);
}
