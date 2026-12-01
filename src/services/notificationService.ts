import notifee, {
  AndroidImportance,
  AndroidNotificationSetting,
  AuthorizationStatus,
  TriggerType,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';
import type { Mosque } from '../types';

const PREFIX = 'jamaat:';
const CHANNEL = 'jamaat-reminders';
const SCHEDULE_KEY = '@jamaat/schedule';
const ANDROID_PERMISSION_KEY = '@jamaat/notification-permission-requested';
const SCHEDULE_DAYS = 9; // At most 45 triggers, below Android's limit of 50.
const PRAYERS = {
  Fajr: 'Fajr',
  Dhuhr: 'Zuhr',
  Asr: 'Asr',
  Maghrib: 'Maghrib',
  Isha: 'Isha',
} as const;

type Reminder = { id: string; timestamp: number; prayer: string };

function getReminders(mosque: Mosque, now: Date): Reminder[] {
  const reminders: Reminder[] = [];
  for (const key of Object.keys(PRAYERS) as (keyof typeof PRAYERS)[]) {
    const time = mosque.prayerTimings.find(row => row.prayer === key)?.jamaat;
    const match = time
      ?.trim()
      .match(/^(\d{1,2})([:.])([0-5]\d)(?:\s*(AM|PM))?$/i);
    if (!match) continue;
    const [, hour, separator, minute, period] = match;
    let hours = Number(hour);
    if (period) {
      if (separator !== ':' || hours < 1 || hours > 12) continue;
      hours = (hours % 12) + (period.toUpperCase() === 'PM' ? 12 : 0);
    } else if (hours > 23) {
      continue;
    }

    for (let offset = 0; offset < SCHEDULE_DAYS; offset++) {
      const date = new Date(now);
      date.setDate(date.getDate() + offset);
      date.setHours(hours, Number(minute), 0, 0);
      const timestamp = date.getTime() - 5 * 60_000;
      if (timestamp <= now.getTime()) continue;
      reminders.push({
        id: `${PREFIX}${encodeURIComponent(
          mosque.placeId,
        )}:${key}:${timestamp}`,
        timestamp,
        prayer: PRAYERS[key],
      });
    }
  }
  return reminders.sort((a, b) => a.timestamp - b.timestamp);
}

export type JamaatPermission =
  | 'requestable'
  | 'blocked'
  | 'exact-alarm'
  | 'channel-blocked'
  | 'allowed';

export async function getJamaatPermission(): Promise<JamaatPermission> {
  const settings = await notifee.getNotificationSettings();
  if (settings.authorizationStatus < AuthorizationStatus.AUTHORIZED) {
    if (
      settings.authorizationStatus === AuthorizationStatus.NOT_DETERMINED ||
      (Platform.OS === 'android' &&
        Number(Platform.Version) >= 33 &&
        !(await AsyncStorage.getItem(ANDROID_PERMISSION_KEY)))
    ) {
      return 'requestable';
    }
    return 'blocked';
  }
  if (Platform.OS === 'android') {
    if (settings.android.alarm === AndroidNotificationSetting.DISABLED) {
      return 'exact-alarm';
    }
    if (await notifee.isChannelBlocked(CHANNEL)) return 'channel-blocked';
  }
  return 'allowed';
}

let permissionRequest: Promise<JamaatPermission> | undefined;

export function requestJamaatPermission(): Promise<JamaatPermission> {
  permissionRequest ??= (async () => {
    if ((await getJamaatPermission()) === 'requestable') {
      await notifee.requestPermission();
      if (Platform.OS === 'android') {
        await AsyncStorage.setItem(ANDROID_PERMISSION_KEY, 'true');
      }
    }
    return getJamaatPermission();
  })().finally(() => {
    permissionRequest = undefined;
  });
  return permissionRequest;
}

export async function openJamaatPermissionSettings(
  permission: JamaatPermission,
): Promise<void> {
  if (permission === 'exact-alarm') {
    await notifee.openAlarmPermissionSettings();
  } else if (Platform.OS === 'android') {
    await notifee.openNotificationSettings(
      permission === 'channel-blocked' ? CHANNEL : undefined,
    );
  } else {
    await Linking.openSettings();
  }
}

// Serial reconciliation ensures a switch always removes the previous mosque's
// triggers before creating any for the new mosque.
let pending: Promise<void> = Promise.resolve();
let revision = 0;

export function updateMosqueNotifications(
  mosque: Mosque | null,
): Promise<void> {
  const request = ++revision;
  const next = pending.then(async () => {
    if (request !== revision) return;

    const pendingIds = await notifee.getTriggerNotificationIds();
    const existing = pendingIds.filter(id => id.startsWith(PREFIX));
    // Leave room for other features' triggers under the conservative app-wide limit.
    const available = Math.max(0, 50 - (pendingIds.length - existing.length));
    const reminders = mosque
      ? getReminders(mosque, new Date()).slice(0, available)
      : [];
    const desiredIds = new Set(reminders.map(reminder => reminder.id));

    // Cancel obsolete triggers before creating replacements.
    const obsolete = existing.filter(id => !desiredIds.has(id));
    if (obsolete.length) await notifee.cancelTriggerNotifications(obsolete);
    if (request !== revision) return;

    const current = existing.filter(id => desiredIds.has(id));
    if (reminders.length && (await getJamaatPermission()) !== 'allowed') {
      if (current.length) await notifee.cancelTriggerNotifications(current);
      await AsyncStorage.removeItem(SCHEDULE_KEY);
      return;
    }
    if (request !== revision) return;

    const ids = new Set(current);
    const missing = reminders.filter(reminder => !ids.has(reminder.id));
    if (missing.length && Platform.OS === 'android') {
      await notifee.createChannel({
        id: CHANNEL,
        name: 'Jamaat reminders',
        importance: AndroidImportance.HIGH,
      });
    }
    for (const { id, timestamp, prayer } of missing) {
      if (request !== revision) return;
      if (timestamp <= Date.now()) continue;
      await notifee.createTriggerNotification(
        {
          id,
          title: `${prayer} Jamaat Reminder`,
          body: `${prayer} ki Jamaat mein sirf 5 minutes baaki hain. Namaz ke liye tayyar ho jaiye!`,
          android: { channelId: CHANNEL, pressAction: { id: 'default' } },
          ios: { sound: 'default' },
        },
        {
          type: TriggerType.TIMESTAMP,
          timestamp,
          ...(Platform.OS === 'android'
            ? { alarmManager: { allowWhileIdle: true } }
            : {}),
        },
      );
      ids.add(id);
    }

    if (mosque) {
      const state = JSON.stringify({
        activeMosqueId: mosque.placeId,
        ids: [...ids].sort(),
      });
      if ((await AsyncStorage.getItem(SCHEDULE_KEY)) !== state) {
        await AsyncStorage.setItem(SCHEDULE_KEY, state);
      }
    } else {
      await AsyncStorage.removeItem(SCHEDULE_KEY);
    }
  });
  // A native or storage error must not prevent later reconciliations.
  pending = next.catch(() => {});
  return next;
}
