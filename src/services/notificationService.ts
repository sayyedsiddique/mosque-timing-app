import notifee, {
  AndroidImportance,
  AndroidNotificationSetting,
  AuthorizationStatus,
  TriggerType,
  type NotificationIOS,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, Platform } from 'react-native';
import {
  localTime,
  prayerTimestamp,
  prayersOnDate,
  prayerMinutes,
} from '../utils/nextJamaat';
import {
  DEFAULT_JAMAAT_ALARM_SETTINGS,
  JAMAAT_ACTION_STOP,
  JAMAAT_ACTION_VIEW_MOSQUE,
  JAMAAT_CATEGORY_ID,
  JAMAAT_REMINDER_PREFIX,
  JAMAAT_TEST_PREFIX,
  buildIosSettingsSignature,
  buildReminderId,
  buildTestReminderId,
  formatReminderCopy,
  getIosSoundName,
  type JamaatAlarmSettings,
} from '../utils/jamaatSettings';
import {
  getAndroidAlarmModule,
  getIosAlarmCapabilities,
  type NativeJamaatAlarmPayload,
} from './jamaatAlarmNative';
import type { Mosque } from '../types';

const CHANNEL = 'jamaat-reminders';
const SCHEDULE_KEY = '@jamaat/schedule';
const ANDROID_PERMISSION_KEY = '@jamaat/notification-permission-requested';
const SCHEDULE_DAYS = 9;
const PRAYERS = {
  Fajr: 'Fajr',
  Dhuhr: 'Zuhr',
  Asr: 'Asr',
  Maghrib: 'Maghrib',
  Isha: 'Isha',
  Jummah: 'Jummah',
} as const;

type Reminder = {
  id: string;
  timestamp: number;
  prayer: string;
  jamaatTime: string;
  title: string;
  body: string;
};

let iosCategoriesConfigured = false;

async function ensureIosCategories(): Promise<void> {
  if (Platform.OS !== 'ios' || iosCategoriesConfigured) return;
  if (typeof notifee.setNotificationCategories !== 'function') return;
  try {
    await notifee.setNotificationCategories([
      {
        id: JAMAAT_CATEGORY_ID,
        actions: [
          {
            id: JAMAAT_ACTION_VIEW_MOSQUE,
            title: 'View Mosque',
            foreground: true,
          },
        ],
      },
    ]);
    iosCategoriesConfigured = true;
  } catch (error) {
    console.warn('[Jamaat] Could not register iOS notification category.', error);
  }
}

export function getRemindersForMosque(
  mosque: Mosque,
  now: Date,
  leadMinutes: number = DEFAULT_JAMAAT_ALARM_SETTINGS.leadMinutes,
): Reminder[] {
  const reminders = new Map<string, Reminder>();
  let day: Date;
  try {
    day = localTime(now, mosque.timezone).date;
  } catch {
    return [];
  }
  const safeLead =
    leadMinutes === 5 || leadMinutes === 10 || leadMinutes === 15
      ? leadMinutes
      : DEFAULT_JAMAAT_ALARM_SETTINGS.leadMinutes;
  for (let offset = 0; offset < SCHEDULE_DAYS; offset++) {
    for (const row of prayersOnDate(mosque, day)) {
      const minutes = prayerMinutes(row.jamaat);
      if (minutes === null) continue;
      const start = prayerTimestamp(day, minutes, mosque.timezone);
      if (start === null) continue;
      const timestamp = start - safeLead * 60000;
      if (timestamp <= now.getTime()) continue;
      const id = buildReminderId(mosque.placeId, row.prayer, timestamp);
      const prayerLabel = PRAYERS[row.prayer];
      const { title, body } = formatReminderCopy(
        prayerLabel,
        safeLead,
        mosque.name,
      );
      reminders.set(id, {
        id,
        timestamp,
        prayer: prayerLabel,
        jamaatTime: row.jamaat,
        title,
        body,
      });
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return [...reminders.values()].sort((a, b) => a.timestamp - b.timestamp);
}

export type JamaatPermission =
  | 'requestable'
  | 'blocked'
  | 'exact-alarm'
  | 'channel-blocked'
  | 'allowed';

function fallbackChannel({ soundEnabled, vibrationEnabled }: JamaatAlarmSettings) {
  if (soundEnabled && vibrationEnabled) return CHANNEL;
  const variant = soundEnabled ? 'sound' : vibrationEnabled ? 'vibration' : 'silent';
  return `${CHANNEL}-${variant}`;
}

export async function getJamaatPermission(config = DEFAULT_JAMAAT_ALARM_SETTINGS): Promise<JamaatPermission> {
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
    const fallback = settings.android.alarm === AndroidNotificationSetting.DISABLED;
    const channel = fallback ? fallbackChannel(config) : CHANNEL + '-alarm';
    if (await notifee.isChannelBlocked(CHANNEL) ||
        (channel !== CHANNEL && await notifee.isChannelBlocked(channel))) {
      return 'channel-blocked';
    }
    if (fallback) {
      return 'exact-alarm';
    }
  }
  return 'allowed';
}

let permissionRequest: Promise<JamaatPermission> | undefined;

export function requestJamaatPermission(config = DEFAULT_JAMAAT_ALARM_SETTINGS): Promise<JamaatPermission> {
  permissionRequest ??= (async () => {
    if ((await getJamaatPermission(config)) === 'requestable') {
      await notifee.requestPermission();
      if (Platform.OS === 'android') {
        await AsyncStorage.setItem(ANDROID_PERMISSION_KEY, 'true');
      }
    }
    return getJamaatPermission(config);
  })().finally(() => {
    permissionRequest = undefined;
  });
  return permissionRequest;
}

export async function openJamaatPermissionSettings(
  permission: JamaatPermission,
): Promise<void> {
  if (permission === 'exact-alarm') {
    const androidAlarm = getAndroidAlarmModule();
    if (androidAlarm) {
      await androidAlarm.openExactAlarmSettings();
      return;
    }
    await notifee.openAlarmPermissionSettings();
  } else if (Platform.OS === 'android') {
    await notifee.openNotificationSettings();
  } else {
    await Linking.openSettings();
  }
}

export async function syncNativeAlarmSettings(
  alarmSettings: JamaatAlarmSettings,
  {
    masterEnabled,
    reminderEnabled,
  }: { masterEnabled: boolean; reminderEnabled: boolean },
): Promise<void> {
  const androidAlarm = getAndroidAlarmModule();
  if (!androidAlarm) return;
  try {
    await androidAlarm.syncSettings({
      masterEnabled,
      reminderEnabled,
      soundEnabled: alarmSettings.soundEnabled,
      vibrationEnabled: alarmSettings.vibrationEnabled,
      silentModeAlarmEnabled: alarmSettings.silentModeAlarmEnabled,
      durationSeconds: alarmSettings.durationSeconds,
      leadMinutes: alarmSettings.leadMinutes,
    });
  } catch (error) {
    console.warn('[Jamaat] Could not sync native alarm settings.', error);
  }
}

export async function stopActiveJamaatReminder(): Promise<void> {
  const androidAlarm = getAndroidAlarmModule();
  if (!androidAlarm) return;
  try {
    await androidAlarm.stopActiveReminder();
  } catch (error) {
    console.warn('[Jamaat] Could not stop active reminder.', error);
  }
}

async function resolveIosNotificationConfig(
  alarmSettings: JamaatAlarmSettings,
): Promise<NotificationIOS> {
  const capabilities = await getIosAlarmCapabilities();
  const config: NotificationIOS = {
    categoryId: JAMAAT_CATEGORY_ID,
    sound: alarmSettings.soundEnabled
      ? getIosSoundName(alarmSettings.durationSeconds)
      : undefined,
    interruptionLevel: capabilities?.timeSensitiveEnabled ? 'timeSensitive' : 'active',
  };
  if (alarmSettings.criticalAlertsEnabled) {
    if (capabilities?.criticalAlertSupported && capabilities.criticalAlertAuthorized) {
      config.interruptionLevel = 'critical';
      if (alarmSettings.soundEnabled) {
        config.criticalVolume = 1.0;
      }
    }
  }
  return config;
}

function buildFallbackAndroidNotification(
  mosque: Mosque,
  alarmSettings: JamaatAlarmSettings,
) {
  return {
    channelId: fallbackChannel(alarmSettings),
    sound: alarmSettings.soundEnabled ? 'jamaat_reminder' : undefined,
    pressAction: { id: 'default' },
    actions: [
      ...(mosque.placeId
        ? [
            {
              title: 'View Mosque',
              pressAction: { id: JAMAAT_ACTION_VIEW_MOSQUE },
            },
          ]
        : []),
      {
        title: 'Stop Reminder',
        pressAction: { id: JAMAAT_ACTION_STOP },
      },
    ],
  };
}

// Serial reconciliation ensures a switch always removes the previous mosque's
// triggers before creating any for the new mosque.
let pending: Promise<void> = Promise.resolve();
let revision = 0;

export function updateMosqueNotifications(
  mosque: Mosque | null,
  masterOff = false,
  alarmSettings: JamaatAlarmSettings = DEFAULT_JAMAAT_ALARM_SETTINGS,
): Promise<void> {
  const request = ++revision;
  const next = pending.then(async () => {
    if (!masterOff && request !== revision) return;

    const androidAlarm = getAndroidAlarmModule();
    await syncNativeAlarmSettings(alarmSettings, {
      masterEnabled: !masterOff,
      reminderEnabled: !masterOff && !!mosque,
    });
    if (!masterOff && request !== revision) return;

    if (masterOff) {
      // Cancel both backends even if listing triggers or reading the cache fails.
      await Promise.all([
        notifee.cancelTriggerNotifications(),
        androidAlarm?.cancelAllReminders(),
        AsyncStorage.removeItem(SCHEDULE_KEY),
      ]);
      return;
    }

    const pendingIds = await notifee.getTriggerNotificationIds();
    const existing = pendingIds.filter(id =>
      id.startsWith(JAMAAT_REMINDER_PREFIX) || (!mosque && id.startsWith(JAMAAT_TEST_PREFIX)),
    );
    // Leave room for other features' triggers under the conservative app-wide limit.
    const available = Math.max(0, 50 - (pendingIds.length - existing.length));
    const reminders = mosque
      ? getRemindersForMosque(mosque, new Date(), alarmSettings.leadMinutes).slice(
          0,
          available,
        )
      : [];

    if (!mosque || reminders.length === 0) {
      if (existing.length) await notifee.cancelTriggerNotifications(existing);
      if (androidAlarm) await androidAlarm.cancelAllReminders();
      await AsyncStorage.removeItem(SCHEDULE_KEY);
      return;
    }

    // Native Android AlarmManager path: avoids duplicate Notifee triggers when active.
    if (androidAlarm) {
      const permission = await getJamaatPermission(alarmSettings);
      if (request !== revision) return;

      if (permission === 'allowed') {
        // Cancel any stale Notifee triggers so there are never duplicate notifications.
        if (existing.length) await notifee.cancelTriggerNotifications(existing);
        const payloads: NativeJamaatAlarmPayload[] = reminders.map(r => ({
          id: r.id,
          mosqueId: mosque.placeId,
          mosqueName: mosque.name,
          prayer: r.prayer,
          timestamp: r.timestamp,
          leadMinutes: alarmSettings.leadMinutes,
          title: r.title,
          body: r.body,
          jamaatTime: r.jamaatTime,
        }));
        const result = await androidAlarm.scheduleReminders(payloads);
        if (result.canScheduleExactAlarms && result.usedExactAlarm) {
          const state = JSON.stringify({
            activeMosqueId: mosque.placeId,
            ids: reminders.map(r => r.id).sort(),
            mode: 'native-exact',
            leadMinutes: alarmSettings.leadMinutes,
          });
          if ((await AsyncStorage.getItem(SCHEDULE_KEY)) !== state) {
            await AsyncStorage.setItem(SCHEDULE_KEY, state);
          }
          return;
        }
        // If native reports exact alarm revoked mid-flight, fall through to Notifee inexact fallback.
      }
      if (permission === 'exact-alarm' || permission === 'allowed') {
        // Exact alarm denied: cancel native alarms and fall back cleanly to Notifee inexact triggers.
        await androidAlarm.cancelAllReminders();
        await scheduleWithNotifee(
          mosque,
          reminders,
          permission === 'allowed' ? [] : existing,
          alarmSettings,
          request,
          { useExactAlarm: false },
        );
        return;
      } else {
        // Notification permission blocked or channel blocked: cancel everything cleanly.
        if (existing.length) await notifee.cancelTriggerNotifications(existing);
        await androidAlarm.cancelAllReminders();
        await AsyncStorage.removeItem(SCHEDULE_KEY);
        return;
      }
    }

    // Standard Notifee path (iOS, or Android when native JamaatAlarm module is not attached).
    const desiredIds = new Set(reminders.map(reminder => reminder.id));
    const obsolete = existing.filter(id => !desiredIds.has(id));
    if (obsolete.length) await notifee.cancelTriggerNotifications(obsolete);
    if (request !== revision) return;

    const current = existing.filter(id => desiredIds.has(id));
    if ((await getJamaatPermission()) !== 'allowed') {
      if (current.length) await notifee.cancelTriggerNotifications(current);
      await AsyncStorage.removeItem(SCHEDULE_KEY);
      return;
    }
    if (request !== revision) return;

    await scheduleWithNotifee(
      mosque,
      reminders,
      current,
      alarmSettings,
      request,
      { useExactAlarm: Platform.OS === 'android' },
    );
  });
  // A native or storage error must not prevent later reconciliations.
  pending = next.catch(() => {});
  return next;
}

async function scheduleWithNotifee(
  mosque: Mosque,
  reminders: Reminder[],
  existingForMosque: string[],
  alarmSettings: JamaatAlarmSettings,
  request: number,
  options: { useExactAlarm: boolean },
): Promise<void> {
  const ios = Platform.OS === 'ios';
  if (ios) await ensureIosCategories();
  const iosConfig = ios ? await resolveIosNotificationConfig(alarmSettings) : undefined;
  const signature = ios
    ? `${buildIosSettingsSignature(alarmSettings)}:${iosConfig?.interruptionLevel}`
    : fallbackChannel(alarmSettings);
  const signatureKey = ios ? 'iosSignature' : 'androidChannel';
  let forceRecreate = false;
  if (existingForMosque.length) {
    const savedRaw = await AsyncStorage.getItem(SCHEDULE_KEY);
    try {
      forceRecreate = JSON.parse(savedRaw ?? '{}')?.[signatureKey] !== signature;
    } catch {
      forceRecreate = true;
    }
  }

  const desiredIds = new Set(reminders.map(r => r.id));
  const obsolete = forceRecreate
    ? existingForMosque
    : existingForMosque.filter(id => !desiredIds.has(id));
  if (obsolete.length) await notifee.cancelTriggerNotifications(obsolete);
  if (request !== revision) return;

  const ids = new Set(forceRecreate ? [] : existingForMosque.filter(id => desiredIds.has(id)));
  const missing = reminders.filter(r => !ids.has(r.id));
  if (missing.length && Platform.OS === 'android') {
    await notifee.createChannel({
      id: fallbackChannel(alarmSettings),
      name: 'Jamaat reminders',
      sound: alarmSettings.soundEnabled ? 'jamaat_reminder' : undefined,
      vibration: alarmSettings.vibrationEnabled,
      importance: AndroidImportance.HIGH,
    });
  }
  for (const { id, timestamp, prayer, title, body } of missing) {
    if (request !== revision) return;
    if (timestamp <= Date.now()) continue;
    await notifee.createTriggerNotification(
      {
        id,
        title,
        body,
        data: {
          mosqueId: mosque.placeId,
          mosqueName: mosque.name,
          prayer,
          reminderId: id,
        },
        android: buildFallbackAndroidNotification(mosque, alarmSettings),
        ios: iosConfig ?? { sound: 'default' },
      },
      {
        type: TriggerType.TIMESTAMP,
        timestamp,
        ...(Platform.OS === 'android' && options.useExactAlarm
          ? { alarmManager: { allowWhileIdle: true } }
          : {}),
      },
    );
    ids.add(id);
  }

  const state = JSON.stringify({
    activeMosqueId: mosque.placeId,
    ids: [...ids].sort(),
    [signatureKey]: signature,
    ...(Platform.OS === 'android' && !options.useExactAlarm
      ? { mode: 'notifee-inexact' }
      : {}),
  });
  if ((await AsyncStorage.getItem(SCHEDULE_KEY)) !== state) {
    await AsyncStorage.setItem(SCHEDULE_KEY, state);
  }
}

/**
 * Schedules a development-only test reminder 10 seconds from now.
 * Uses an isolated ID prefix so it never interferes with real Jamaat reminders.
 */
export function scheduleTestJamaatReminder(
  alarmSettings: JamaatAlarmSettings,
  mosque?: Mosque | null,
  delayMs = 10_000,
) {
  // Serialize test creation with OFF so cancellation cannot miss an in-flight trigger.
  const task = pending.then(() => createTestReminder(alarmSettings, mosque, delayMs));
  pending = task.then(() => undefined, () => undefined);
  return task;
}

async function createTestReminder(
  alarmSettings: JamaatAlarmSettings,
  mosque?: Mosque | null,
  delayMs = 10_000,
): Promise<{ id: string; timestamp: number; mode: 'native' | 'notifee' }> {
  const id = buildTestReminderId(Date.now());
  const title = 'Test Jamaat Reminder';
  const body = mosque
    ? `Test reminder for ${mosque.name}. Duration: ${alarmSettings.durationSeconds}s.`
    : `Test reminder triggered. Duration: ${alarmSettings.durationSeconds}s. Tap Stop Reminder to dismiss.`;

  const androidAlarm = getAndroidAlarmModule();
  if (androidAlarm) {
    const res = await androidAlarm.scheduleTestReminder({
      id,
      delayMs,
      mosqueId: mosque?.placeId ?? '',
      mosqueName: mosque?.name ?? 'Test Masjid',
      prayer: 'Test',
      leadMinutes: alarmSettings.leadMinutes,
      title,
      body,
      jamaatTime: '',
    });
    return { id: res.id, timestamp: res.timestamp, mode: 'native' };
  }

  const timestamp = Date.now() + delayMs;
  if (Platform.OS === 'android') {
    await notifee.createChannel({
      id: fallbackChannel(alarmSettings),
      name: 'Jamaat reminders',
      sound: alarmSettings.soundEnabled ? 'jamaat_reminder' : undefined,
      vibration: alarmSettings.vibrationEnabled,
      importance: AndroidImportance.HIGH,
    });
  } else {
    await ensureIosCategories();
  }
  const iosConfig =
    Platform.OS === 'ios'
      ? await resolveIosNotificationConfig(alarmSettings)
      : undefined;

  await notifee.createTriggerNotification(
    {
      id,
      title,
      body,
      data: {
        mosqueId: mosque?.placeId ?? '',
        mosqueName: mosque?.name ?? '',
        isTest: 'true',
      },
      android: {
        channelId: fallbackChannel(alarmSettings),
        sound: alarmSettings.soundEnabled ? 'jamaat_reminder' : undefined,
        pressAction: { id: 'default' },
        actions: [
          {
            title: 'Stop Reminder',
            pressAction: { id: JAMAAT_ACTION_STOP },
          },
        ],
      },
      ios: iosConfig ?? { sound: 'default' },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp,
    },
  );
  return { id, timestamp, mode: 'notifee' };
}
