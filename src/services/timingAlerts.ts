import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, {
  AndroidImportance,
  AuthorizationStatus,
} from '@notifee/react-native';
import { getApps } from '@react-native-firebase/app';
import {
  getMessaging,
  getToken,
  setBackgroundMessageHandler,
  type FirebaseMessagingTypes,
} from '@react-native-firebase/messaging';
import { Platform, AppState } from 'react-native';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import api from '../api/apiInstance';
import { getActiveMosque } from '../api/mosqueApis/mosqueApis';
import { queryClient } from '../config/queryClient';
import { ReactQueryKeys } from '../utils/constantData';
import { nearestJamaat } from '../utils/nextJamaat';
import { resolveJamaatSettings } from '../utils/jamaatSettings';
import { loadFavorites, loadSettings } from './storageService';
import { getInstallationId } from './installationId';
import { updateMosqueNotifications } from './notificationService';
import type { Mosque } from '../types';

const subscriptionKey = '@timings/subscription';
const nearbyKey = '@timings/nearby';
const channelId = 'timing-updates';
export function messagingClient() {
  return getApps().some(app => app.name === '[DEFAULT]')
    ? getMessaging()
    : null;
}

export function eligiblePlaces(ids: string[], enabled: boolean) {
  return enabled ? [...new Set(ids.filter(Boolean))].sort() : [];
}

// Serialize full replacements so a slow add cannot overwrite a later removal.
let acknowledged: { value: string; at: number } | undefined;
let syncing = Promise.resolve();
export function syncAlerts(ids: string[], enabled: boolean) {
  const task = syncing.then(async () => {
    const client = messagingClient();
    if (!client) return;
    const saved = await AsyncStorage.getItem(subscriptionKey);
    const previous = saved
      ? (JSON.parse(saved) as { installationId: string })
      : null;
    const allowed =
      enabled &&
      ids.length > 0 &&
      (await notifee.getNotificationSettings()).authorizationStatus >=
        AuthorizationStatus.AUTHORIZED;
    const placeIds = eligiblePlaces(ids, allowed);
    if (!placeIds.length && !previous) return;
    const installationId = await getInstallationId();
    const token = placeIds.length ? await getToken(client) : null;
    const body = {
      installationId,
      token,
      platform: Platform.OS,
      placeIds,
      enabled: !!token,
    };
    const value = JSON.stringify(body);
    if (
      previous &&
      acknowledged?.value === value &&
      Date.now() - acknowledged.at < 86400000
    )
      return;
    // Keep a dirty marker across timeouts, including interrupted first registrations.
    acknowledged = undefined;
    if (!previous)
      await AsyncStorage.setItem(
        subscriptionKey,
        JSON.stringify({ installationId }),
      );
    await api.put(API_ENDPOINTS.TIMING_SUBSCRIPTION, {
      ...body,
      previousInstallationId: previous?.installationId ?? null,
    });
    if (token) {
      await AsyncStorage.setItem(
        subscriptionKey,
        JSON.stringify({ installationId }),
      );
      acknowledged = { value, at: Date.now() };
    } else await AsyncStorage.removeItem(subscriptionKey);
  });
  syncing = task.catch(() => {});
  return task;
}

export async function refreshTimings(placeId?: string) {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: [ReactQueryKeys.getNearbyMosques],
    }),
    queryClient.invalidateQueries({
      queryKey: placeId ? ['activeMosque', placeId] : ['activeMosque'],
    }),
  ]);
}

// Preserve distance order without collecting or transmitting a new GPS fix.
export function rememberNearby(rows: Mosque[] | null) {
  if (!rows) return AsyncStorage.removeItem(nearbyKey);
  return AsyncStorage.setItem(
    nearbyKey,
    JSON.stringify(
      rows.map(
        ({
          placeId,
          name,
          timezone,
          effectiveFrom,
          effectiveUntil,
          prayerTimings,
          distanceKm,
        }) => ({
          placeId,
          name,
          timezone,
          effectiveFrom,
          effectiveUntil,
          prayerTimings,
          distanceKm,
        }),
      ),
    ),
  );
}

export async function backgroundReconcile(placeId: string) {
  const snapshot = await AsyncStorage.getItem(nearbyKey);
  if (!snapshot) return;
  const rows: Mosque[] = JSON.parse(snapshot);
  const index = rows.findIndex(m => m.placeId === placeId);
  if (index < 0) return;
  try {
    const latest = await getActiveMosque(placeId);
    rows[index] = { ...latest, distanceKm: rows[index].distanceKm };
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status !== 404)
      throw error;
    rows.splice(index, 1);
  }
  const settings = await loadSettings();
  if (
    !settings?.notificationsEnabled ||
    settings.jamaatEnabled === false ||
    AppState.currentState === 'active' ||
    (await AsyncStorage.getItem(nearbyKey)) !== snapshot
  )
    return;
  await rememberNearby(rows);
  const source = nearestJamaat(rows, new Date())?.mosque ?? rows[0] ?? null;
  await updateMosqueNotifications(
    source,
    false,
    resolveJamaatSettings(settings),
  );
}

type Message = Pick<
  FirebaseMessagingTypes.RemoteMessage,
  'data' | 'notification'
>;
let processing = Promise.resolve();
export function receiveTiming(message: Message, background = false) {
  processing = processing
    .then(async () => {
      const data = message.data;
      if (data?.type !== 'MOSQUE_TIMING_UPDATED') return;
      const { placeId, eventId, scheduleVersion, title, body } = data;
      const version = Number(scheduleVersion);
      if (
        typeof placeId !== 'string' ||
        !placeId ||
        typeof eventId !== 'string' ||
        !eventId ||
        !Number.isSafeInteger(version) ||
        version < 1
      )
        return;
      const key = '@timings/version/' + placeId;
      if (Number(await AsyncStorage.getItem(key)) >= version) return;
      const settings = await loadSettings();
      const visible =
        settings?.notificationsEnabled &&
        settings.timingAlertsEnabled !== false &&
        (await loadFavorites()).includes(placeId);
      if (
        visible &&
        !(background && message.notification) &&
        typeof title === 'string' &&
        typeof body === 'string'
      ) {
        if (Platform.OS === 'android')
          await notifee.createChannel({
            id: channelId,
            name: 'Timing Change Alerts',
            importance: AndroidImportance.HIGH,
          });
        await notifee.displayNotification({
          id: 'timing-' + eventId,
          title,
          body,
          data: { type: data.type, placeId, eventId },
          android: { channelId, pressAction: { id: 'default' } },
        });
      }
      if (background && AppState.currentState !== 'active')
        await backgroundReconcile(placeId);
      else await refreshTimings(placeId);
      await AsyncStorage.setItem(key, String(version));
    })
    .catch(() => {
      console.warn('[Timings] Push processing failed. Refreshing on resume.');
    });
  return processing;
}

export function registerTimingBackground() {
  const client = messagingClient();
  if (client)
    setBackgroundMessageHandler(client, message =>
      receiveTiming(message, true),
    );
}
