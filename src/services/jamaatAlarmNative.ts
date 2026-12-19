import { NativeModules, Platform } from 'react-native';

export type NativeJamaatAlarmPayload = {
  id: string;
  mosqueId: string;
  mosqueName: string;
  prayer: string;
  timestamp: number;
  leadMinutes: number;
  title: string;
  body: string;
  jamaatTime: string;
};

export type NativeScheduleResult = {
  scheduledCount: number;
  usedExactAlarm: boolean;
  canScheduleExactAlarms: boolean;
};

export type NativeTestReminderResult = {
  id: string;
  timestamp: number;
  usedExactAlarm: boolean;
  canScheduleExactAlarms: boolean;
};

export type AndroidAlarmCapabilities = {
  canScheduleExactAlarms: boolean;
  hasVibrator: boolean;
  notificationsEnabled: boolean;
  alarmVolume: number;
  maxAlarmVolume: number;
  ringerMode: number; // 0 = silent, 1 = vibrate, 2 = normal
  dndFilter: number;  // 1 = all, 2 = priority, 3 = none, 4 = alarms
  channelBlocked: boolean;
  alarmChannelBlocked: boolean;
  batteryOptimizationIgnored: boolean;
  hasActiveReminder: boolean;
};

export type IosAlarmCapabilities = {
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  timeSensitiveSupported: boolean;
  timeSensitiveEnabled: boolean;
  criticalAlertSupported: boolean;
  criticalAlertAuthorized: boolean;
};

export type DeliveredNativeReminder = {
  id: string;
  title: string;
  body: string;
  timestamp: number;
  mosqueId?: string;
};

type AndroidNativeModule = {
  syncSettings(settings: {
    masterEnabled: boolean;
    reminderEnabled: boolean;
    soundEnabled: boolean;
    vibrationEnabled: boolean;
    silentModeAlarmEnabled: boolean;
    durationSeconds: number;
    leadMinutes: number;
  }): Promise<boolean>;
  scheduleReminders(
    reminders: NativeJamaatAlarmPayload[],
  ): Promise<NativeScheduleResult>;
  cancelAllReminders(): Promise<boolean>;
  cancelMosqueReminders(mosqueId: string): Promise<boolean>;
  stopActiveReminder(): Promise<boolean>;
  scheduleTestReminder(payload: {
    id: string;
    delayMs: number;
    mosqueId?: string;
    mosqueName?: string;
    prayer?: string;
    leadMinutes?: number;
    title: string;
    body: string;
    jamaatTime?: string;
  }): Promise<NativeTestReminderResult>;
  getCapabilities(): Promise<AndroidAlarmCapabilities>;
  getDeliveredReminders(): Promise<DeliveredNativeReminder[]>;
  openExactAlarmSettings(): Promise<void>;
  openBatteryOptimizationSettings(): Promise<void>;
};

type IosNativeModule = {
  getCapabilities(): Promise<IosAlarmCapabilities>;
  requestCriticalAlertPermission(): Promise<{
    supported: boolean;
    granted: boolean;
  }>;
};

export function getAndroidAlarmModule(): AndroidNativeModule | undefined {
  if (Platform.OS !== 'android') return undefined;
  const mod = NativeModules.JamaatAlarm as AndroidNativeModule | undefined;
  return mod && typeof mod.scheduleReminders === 'function' ? mod : undefined;
}

export function getIosAlarmModule(): IosNativeModule | undefined {
  if (Platform.OS !== 'ios') return undefined;
  const mod = NativeModules.JamaatAlarmIOS as IosNativeModule | undefined;
  return mod && typeof mod.getCapabilities === 'function' ? mod : undefined;
}

export async function getAndroidAlarmCapabilities(): Promise<AndroidAlarmCapabilities | null> {
  const mod = getAndroidAlarmModule();
  if (!mod) return null;
  try {
    return await mod.getCapabilities();
  } catch {
    return null;
  }
}

export async function getIosAlarmCapabilities(): Promise<IosAlarmCapabilities | null> {
  const mod = getIosAlarmModule();
  if (!mod) return null;
  try {
    return await mod.getCapabilities();
  } catch {
    return null;
  }
}

export async function requestIosCriticalAlerts(): Promise<{
  supported: boolean;
  granted: boolean;
}> {
  const mod = getIosAlarmModule();
  if (!mod) return { supported: false, granted: false };
  try {
    return await mod.requestCriticalAlertPermission();
  } catch {
    return { supported: false, granted: false };
  }
}

export async function openBatteryOptimizationSettings(): Promise<void> {
  const mod = getAndroidAlarmModule();
  if (!mod) return;
  try {
    await mod.openBatteryOptimizationSettings();
  } catch {
    // Ignore unsupported device settings screen
  }
}
