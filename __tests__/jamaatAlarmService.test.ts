import notifee, {
  AndroidNotificationSetting,
  AuthorizationStatus,
  EventType,
} from '@notifee/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';
import {
  DEFAULT_JAMAAT_ALARM_SETTINGS,
  JAMAAT_ACTION_STOP,
  JAMAAT_ACTION_VIEW_MOSQUE,
  JAMAAT_CATEGORY_ID,
  buildIosSettingsSignature,
  buildReminderId,
  buildTestReminderId,
  getIosSoundName,
  migrateAppSettings,
  resolveJamaatSettings,
} from '../src/utils/jamaatSettings';
import {
  getRemindersForMosque,
  scheduleTestJamaatReminder,
  updateMosqueNotifications,
} from '../src/services/notificationService';
import {
  getUnread,
  handleNotificationEvent,
  syncInbox,
} from '../src/services/notificationInbox';
import {
  navigationRef,
  setNotificationNavigationReady,
} from '../src/navigation/notificationNavigation';
import type { Mosque } from '../src/types';

const nativeNotifee = jest.mocked(notifee);

const sampleMosque: Mosque = {
  placeId: 'masjid-tawheed',
  name: 'Masjid-e-Tawheed',
  address: 'Main Rd',
  latitude: 17.4,
  longitude: 78.4,
  distanceKm: 0.2,
  isVerified: true,
  timingAvailable: true,
  prayerTimings: [
    { prayer: 'Fajr', azaan: '5:00 AM', jamaat: '5:30 AM' },
    { prayer: 'Asr', azaan: '4:00 PM', jamaat: '4:30 PM' },
  ],
};

function createMockAndroidAlarm() {
  return {
    syncSettings: jest.fn(async () => true),
    scheduleReminders: jest.fn(async (items: unknown[]) => ({
      scheduledCount: items.length,
      usedExactAlarm: true,
      canScheduleExactAlarms: true,
    })),
    cancelAllReminders: jest.fn(async () => true),
    cancelMosqueReminders: jest.fn(async () => true),
    stopActiveReminder: jest.fn(async () => true),
    scheduleTestReminder: jest.fn(async (payload: { id: string; delayMs: number }) => ({
      id: payload.id,
      timestamp: Date.now() + payload.delayMs,
      usedExactAlarm: true,
      canScheduleExactAlarms: true,
    })),
    getCapabilities: jest.fn(async () => ({
      canScheduleExactAlarms: true,
      hasVibrator: true,
      notificationsEnabled: true,
      alarmVolume: 5,
      maxAlarmVolume: 7,
      ringerMode: 2,
      dndFilter: 1,
      channelBlocked: false,
      alarmChannelBlocked: false,
      batteryOptimizationIgnored: true,
      hasActiveReminder: false,
    })),
    getDeliveredReminders: jest.fn(
      async (): Promise<
        Array<{
          id: string;
          title: string;
          body: string;
          timestamp: number;
          mosqueId?: string;
        }>
      > => [],
    ),
    openExactAlarmSettings: jest.fn(async () => {}),
    openBatteryOptimizationSettings: jest.fn(async () => {}),
  };
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 19, 12, 0));
  await AsyncStorage.clear();
  delete NativeModules.JamaatAlarm;
  delete NativeModules.JamaatAlarmIOS;
  nativeNotifee.getTriggerNotificationIds.mockResolvedValue([]);
  nativeNotifee.getDisplayedNotifications.mockResolvedValue([]);
  nativeNotifee.getNotificationSettings.mockResolvedValue({
    authorizationStatus: AuthorizationStatus.AUTHORIZED,
    android: { alarm: AndroidNotificationSetting.ENABLED },
  } as Awaited<ReturnType<typeof notifee.getNotificationSettings>>);
});

afterEach(() => {
  delete NativeModules.JamaatAlarm;
  delete NativeModules.JamaatAlarmIOS;
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('jamaatSettings helpers & migration', () => {
  test('resolves defaults safely for legacy settings objects', () => {
    expect(resolveJamaatSettings(undefined)).toEqual(
      DEFAULT_JAMAAT_ALARM_SETTINGS,
    );
    expect(resolveJamaatSettings({ notificationsEnabled: true })).toEqual(
      DEFAULT_JAMAAT_ALARM_SETTINGS,
    );
  });

  test('migrates invalid persisted values back to safe defaults', () => {
    const migrated = migrateAppSettings({
      language: 'en',
      reminderSoundEnabled: 'yes',
      reminderVibrationEnabled: null,
      silentModeAlarmEnabled: 1,
      reminderDurationSeconds: 99,
      remindBeforeMinutes: 7,
      criticalAlertsEnabled: 'true',
    });
    expect(migrated).toMatchObject({
      language: 'en',
      reminderSoundEnabled: true,
      reminderVibrationEnabled: true,
      silentModeAlarmEnabled: false,
      reminderDurationSeconds: 30,
      remindBeforeMinutes: 10,
      criticalAlertsEnabled: false,
    });
  });

  test('generates stable unique IDs and isolated test IDs', () => {
    const t1 = new Date(2026, 11, 19, 16, 25).getTime();
    const t2 = new Date(2026, 11, 20, 16, 25).getTime();
    expect(buildReminderId('place/a', 'Asr', t1)).toBe(
      `jamaat:place%2Fa:Asr:${t1}`,
    );
    expect(buildReminderId('place/a', 'Asr', t1)).not.toBe(
      buildReminderId('place/a', 'Asr', t2),
    );
    expect(buildReminderId('place/a', 'Asr', t1)).not.toBe(
      buildReminderId('place/b', 'Asr', t1),
    );
    expect(buildTestReminderId(t1).startsWith('jamaat-test:')).toBe(true);
  });

  test('maps iOS bundled sounds strictly under 30 seconds', () => {
    expect(getIosSoundName(5)).toBe('jamaat_reminder_5s.caf');
    expect(getIosSoundName(15)).toBe('jamaat_reminder_15s.caf');
    expect(getIosSoundName(30)).toBe('jamaat_reminder_29s.caf');
  });

  test('computes distinct signatures when sound, duration, lead, or critical changes', () => {
    const base = buildIosSettingsSignature(DEFAULT_JAMAAT_ALARM_SETTINGS);
    expect(
      buildIosSettingsSignature({
        ...DEFAULT_JAMAAT_ALARM_SETTINGS,
        soundEnabled: false,
      }),
    ).not.toBe(base);
    expect(
      buildIosSettingsSignature({
        ...DEFAULT_JAMAAT_ALARM_SETTINGS,
        durationSeconds: 15,
      }),
    ).not.toBe(base);
    expect(
      buildIosSettingsSignature({
        ...DEFAULT_JAMAAT_ALARM_SETTINGS,
        leadMinutes: 5,
      }),
    ).not.toBe(base);
  });
});

describe('lead time calculation', () => {
  test('supports 5, 10, and 15 minute lead times', () => {
    const now = new Date(2026, 11, 19, 12, 0);
    const r5 = getRemindersForMosque(sampleMosque, now, 5)[0];
    const r10 = getRemindersForMosque(sampleMosque, now, 10)[0];
    const r15 = getRemindersForMosque(sampleMosque, now, 15)[0];

    expect(r5.timestamp).toBe(new Date(2026, 11, 19, 16, 25).getTime());
    expect(r10.timestamp).toBe(new Date(2026, 11, 19, 16, 20).getTime());
    expect(r15.timestamp).toBe(new Date(2026, 11, 19, 16, 15).getTime());
    expect(r10.body).toContain('10 minutes');
  });
});

describe('Android native JamaatAlarm integration', () => {
  test('schedules via native AlarmManager and removes stale Notifee triggers to prevent duplicates', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const mockAlarm = createMockAndroidAlarm();
    NativeModules.JamaatAlarm = mockAlarm;
    nativeNotifee.getTriggerNotificationIds.mockResolvedValue([
      'jamaat:old-mosque:Asr:123',
      'other-feature:1',
    ]);

    const config = {
      ...DEFAULT_JAMAAT_ALARM_SETTINGS,
      silentModeAlarmEnabled: true,
      durationSeconds: 15 as const,
      leadMinutes: 10 as const,
    };

    await updateMosqueNotifications(sampleMosque, false, config);

    expect(mockAlarm.syncSettings).toHaveBeenCalledWith({
      masterEnabled: true,
      reminderEnabled: true,
      soundEnabled: true,
      vibrationEnabled: true,
      silentModeAlarmEnabled: true,
      durationSeconds: 15,
      leadMinutes: 10,
    });
    expect(nativeNotifee.cancelTriggerNotifications).toHaveBeenCalledWith([
      'jamaat:old-mosque:Asr:123',
    ]);
    expect(nativeNotifee.createTriggerNotification).not.toHaveBeenCalled();
    expect(mockAlarm.scheduleReminders).toHaveBeenCalledTimes(1);
    const items = mockAlarm.scheduleReminders.mock.calls[0][0] as Array<{
      mosqueId: string;
      leadMinutes: number;
    }>;
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].mosqueId).toBe('masjid-tawheed');
    expect(items[0].leadMinutes).toBe(10);
  });

  test('falls back to inexact Notifee trigger when exact alarm access is denied on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const mockAlarm = createMockAndroidAlarm();
    NativeModules.JamaatAlarm = mockAlarm;
    nativeNotifee.getNotificationSettings.mockResolvedValue({
      authorizationStatus: AuthorizationStatus.AUTHORIZED,
      android: { alarm: AndroidNotificationSetting.DISABLED },
    } as Awaited<ReturnType<typeof notifee.getNotificationSettings>>);

    await updateMosqueNotifications(
      sampleMosque,
      false,
      DEFAULT_JAMAAT_ALARM_SETTINGS,
    );

    expect(mockAlarm.cancelAllReminders).toHaveBeenCalledTimes(1);
    expect(mockAlarm.scheduleReminders).not.toHaveBeenCalled();
    expect(nativeNotifee.createTriggerNotification).toHaveBeenCalled();
    const trigger = nativeNotifee.createTriggerNotification.mock.calls[0][1];
    expect(trigger).not.toHaveProperty('alarmManager');
  });

  test.each([
    [true, false, 'sound'],
    [false, true, 'vibration'],
    [false, false, 'silent'],
  ] as const)('replaces pending fallback alerts on sound=%s vibration=%s', async (soundEnabled, vibrationEnabled, variant) => {
    jest.replaceProperty(Platform, 'OS', 'android');
    NativeModules.JamaatAlarm = createMockAndroidAlarm();
    nativeNotifee.getNotificationSettings.mockResolvedValue({
      authorizationStatus: AuthorizationStatus.AUTHORIZED,
      android: { alarm: AndroidNotificationSetting.DISABLED },
    } as Awaited<ReturnType<typeof notifee.getNotificationSettings>>);
    await updateMosqueNotifications(sampleMosque);
    const ids = nativeNotifee.createTriggerNotification.mock.calls.map(([n]) => n.id!);
    nativeNotifee.getTriggerNotificationIds.mockResolvedValue(ids);
    nativeNotifee.createTriggerNotification.mockClear();
    await updateMosqueNotifications(sampleMosque, false, {
      ...DEFAULT_JAMAAT_ALARM_SETTINGS, soundEnabled, vibrationEnabled,
    });
    expect(nativeNotifee.cancelTriggerNotifications).toHaveBeenCalledWith(ids);
    expect(nativeNotifee.createTriggerNotification.mock.calls[0][0].android?.channelId)
      .toBe('jamaat-reminders-' + variant);
  });

  test('master OFF clears both backends without depending on trigger enumeration', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const alarm = createMockAndroidAlarm();
    NativeModules.JamaatAlarm = alarm;
    await updateMosqueNotifications(null, true);
    expect(nativeNotifee.getTriggerNotificationIds).not.toHaveBeenCalled();
    expect(nativeNotifee.cancelTriggerNotifications).toHaveBeenCalledWith();
    expect(alarm.cancelAllReminders).toHaveBeenCalled();
    expect(alarm.scheduleReminders).not.toHaveBeenCalled();
  });

  test('cancels native alarms when disabled or when no mosque is available', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const mockAlarm = createMockAndroidAlarm();
    NativeModules.JamaatAlarm = mockAlarm;

    await updateMosqueNotifications(null, true, DEFAULT_JAMAAT_ALARM_SETTINGS);
    expect(mockAlarm.syncSettings).toHaveBeenCalledWith(
      expect.objectContaining({ masterEnabled: false, reminderEnabled: false }),
    );
    expect(mockAlarm.cancelAllReminders).toHaveBeenCalledTimes(1);
  });

  test('schedules an isolated test reminder via native module on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const mockAlarm = createMockAndroidAlarm();
    NativeModules.JamaatAlarm = mockAlarm;

    const result = await scheduleTestJamaatReminder(
      DEFAULT_JAMAAT_ALARM_SETTINGS,
      sampleMosque,
    );
    expect(result.mode).toBe('native');
    expect(result.id.startsWith('jamaat-test:')).toBe(true);
    expect(mockAlarm.scheduleTestReminder).toHaveBeenCalledTimes(1);
  });
});

describe('iOS notification behavior', () => {
  test('uses standard interruption without special authorization, bundled <30s sound, and re-schedules when sound changes', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    await updateMosqueNotifications(sampleMosque, false, {
      ...DEFAULT_JAMAAT_ALARM_SETTINGS,
      durationSeconds: 30,
      soundEnabled: true,
    });

    expect(nativeNotifee.setNotificationCategories).toHaveBeenCalledWith([
      expect.objectContaining({ id: JAMAAT_CATEGORY_ID }),
    ]);
    const firstNotice = nativeNotifee.createTriggerNotification.mock.calls[0][0];
    expect(firstNotice.ios).toMatchObject({
      categoryId: JAMAAT_CATEGORY_ID,
      sound: 'jamaat_reminder_29s.caf',
      interruptionLevel: 'active',
    });

    const ids = nativeNotifee.createTriggerNotification.mock.calls.map(
      ([n]) => n.id!,
    );
    nativeNotifee.getTriggerNotificationIds.mockResolvedValue(ids);
    nativeNotifee.createTriggerNotification.mockClear();

    await updateMosqueNotifications(sampleMosque, false, {
      ...DEFAULT_JAMAAT_ALARM_SETTINGS,
      durationSeconds: 30,
      soundEnabled: false,
    });

    expect(nativeNotifee.cancelTriggerNotifications).toHaveBeenCalledWith(ids);
    expect(
      nativeNotifee.createTriggerNotification.mock.calls[0][0].ios?.sound,
    ).toBeUndefined();
  });

  test('never uses critical alerts unless entitlement is authorized', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    NativeModules.JamaatAlarmIOS = {
      getCapabilities: jest.fn(async () => ({
        notificationsEnabled: true,
        soundEnabled: true,
        timeSensitiveSupported: true,
        timeSensitiveEnabled: true,
        criticalAlertSupported: false,
        criticalAlertAuthorized: false,
      })),
      requestCriticalAlertPermission: jest.fn(async () => ({
        supported: false,
        granted: false,
      })),
    };

    await updateMosqueNotifications(sampleMosque, false, {
      ...DEFAULT_JAMAAT_ALARM_SETTINGS,
      criticalAlertsEnabled: true,
    });

    expect(
      nativeNotifee.createTriggerNotification.mock.calls[0][0].ios
        ?.interruptionLevel,
    ).toBe('timeSensitive');
  });
});

describe('notification actions & native inbox sync', () => {
  test('Stop Reminder stops native alarm and dismisses notification', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const mockAlarm = createMockAndroidAlarm();
    NativeModules.JamaatAlarm = mockAlarm;

    await handleNotificationEvent({
      type: EventType.ACTION_PRESS,
      detail: {
        pressAction: { id: JAMAAT_ACTION_STOP },
        notification: {
          id: 'jamaat:masjid-tawheed:Asr:1700000000000',
          title: 'Asr Jamaat Reminder',
          body: 'Test',
        },
      },
    });

    expect(mockAlarm.stopActiveReminder).toHaveBeenCalledTimes(1);
    expect(nativeNotifee.cancelDisplayedNotification).toHaveBeenCalledWith(
      'jamaat:masjid-tawheed:Asr:1700000000000',
    );
  });

  test('View Mosque action stops active alarm and navigates to MosqueDetails', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const mockAlarm = createMockAndroidAlarm();
    NativeModules.JamaatAlarm = mockAlarm;
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    setNotificationNavigationReady(true);
    const navSpy = jest
      .spyOn(navigationRef, 'navigate')
      .mockImplementation(() => {});

    await handleNotificationEvent({
      type: EventType.ACTION_PRESS,
      detail: {
        pressAction: { id: JAMAAT_ACTION_VIEW_MOSQUE },
        notification: {
          id: 'jamaat:masjid-tawheed:Asr:1700000000001',
          title: 'Asr Jamaat Reminder',
          body: 'Test',
          data: { mosqueId: 'masjid-tawheed' },
        },
      },
    });

    expect(mockAlarm.stopActiveReminder).toHaveBeenCalledTimes(1);
    expect(navSpy).toHaveBeenCalledWith('MosqueDetails', {
      placeId: 'masjid-tawheed',
    });
    setNotificationNavigationReady(false);
  });

  test('syncInbox imports natively-delivered Android reminders', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const mockAlarm = createMockAndroidAlarm();
    mockAlarm.getDeliveredReminders.mockResolvedValue([
      {
        id: 'jamaat:masjid-tawheed:Maghrib:1700050000000',
        title: 'Maghrib Jamaat Reminder',
        body: 'Maghrib in 5 minutes',
        timestamp: 1700050000000,
        mosqueId: 'masjid-tawheed',
      },
    ]);
    NativeModules.JamaatAlarm = mockAlarm;

    await syncInbox();
    expect(getUnread()?.map(n => n.id)).toContain(
      'jamaat:masjid-tawheed:Maghrib:1700050000000',
    );
  });
});
