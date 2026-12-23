import type { AppSettings, PrayerName } from '../types';

export const REMINDER_DURATIONS = [5, 15, 30] as const;
export const REMIND_BEFORE_OPTIONS = [5, 10, 15] as const;

export type ReminderDurationSeconds = (typeof REMINDER_DURATIONS)[number];
export type RemindBeforeMinutes = (typeof REMIND_BEFORE_OPTIONS)[number];

export type JamaatAlarmSettings = {
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  silentModeAlarmEnabled: boolean;
  durationSeconds: ReminderDurationSeconds;
  leadMinutes: RemindBeforeMinutes;
  criticalAlertsEnabled: boolean;
};

export const DEFAULT_JAMAAT_ALARM_SETTINGS: JamaatAlarmSettings = {
  soundEnabled: true,
  vibrationEnabled: true,
  silentModeAlarmEnabled: false,
  durationSeconds: 30,
  leadMinutes: 10,
  criticalAlertsEnabled: false,
};

export const JAMAAT_REMINDER_PREFIX = 'jamaat:';
export const JAMAAT_TEST_PREFIX = 'jamaat-test:';
export const JAMAAT_CATEGORY_ID = 'jamaat-reminder';
export const JAMAAT_ACTION_STOP = 'stop-reminder';
export const JAMAAT_ACTION_VIEW_MOSQUE = 'view-mosque';

export function isValidDuration(
  value: unknown,
): value is ReminderDurationSeconds {
  return value === 5 || value === 15 || value === 30;
}

export function isValidLeadMinutes(
  value: unknown,
): value is RemindBeforeMinutes {
  return value === 5 || value === 10 || value === 15;
}

/**
 * Safely resolves alarm settings from potentially older/migrated AppSettings.
 * Missing or invalid fields gracefully fall back to safe defaults.
 */
export function resolveJamaatSettings(
  settings?: Partial<AppSettings> | null,
): JamaatAlarmSettings {
  return {
    soundEnabled:
      typeof settings?.reminderSoundEnabled === 'boolean'
        ? settings.reminderSoundEnabled
        : DEFAULT_JAMAAT_ALARM_SETTINGS.soundEnabled,
    vibrationEnabled:
      typeof settings?.reminderVibrationEnabled === 'boolean'
        ? settings.reminderVibrationEnabled
        : DEFAULT_JAMAAT_ALARM_SETTINGS.vibrationEnabled,
    silentModeAlarmEnabled:
      typeof settings?.silentModeAlarmEnabled === 'boolean'
        ? settings.silentModeAlarmEnabled
        : DEFAULT_JAMAAT_ALARM_SETTINGS.silentModeAlarmEnabled,
    durationSeconds: isValidDuration(settings?.reminderDurationSeconds)
      ? settings.reminderDurationSeconds
      : DEFAULT_JAMAAT_ALARM_SETTINGS.durationSeconds,
    leadMinutes: isValidLeadMinutes(settings?.remindBeforeMinutes)
      ? settings.remindBeforeMinutes
      : DEFAULT_JAMAAT_ALARM_SETTINGS.leadMinutes,
    criticalAlertsEnabled:
      typeof settings?.criticalAlertsEnabled === 'boolean'
        ? settings.criticalAlertsEnabled
        : DEFAULT_JAMAAT_ALARM_SETTINGS.criticalAlertsEnabled,
  };
}

/**
 * Safely migrates persisted settings JSON from older app versions.
 */
export function migrateAppSettings(
  stored: Record<string, unknown> | null | undefined,
): Partial<AppSettings> | null {
  if (!stored || typeof stored !== 'object') return null;
  const migrated: Record<string, unknown> = { ...stored };
  if ('reminderSoundEnabled' in migrated && typeof migrated.reminderSoundEnabled !== 'boolean') {
    migrated.reminderSoundEnabled = DEFAULT_JAMAAT_ALARM_SETTINGS.soundEnabled;
  }
  if ('reminderVibrationEnabled' in migrated && typeof migrated.reminderVibrationEnabled !== 'boolean') {
    migrated.reminderVibrationEnabled = DEFAULT_JAMAAT_ALARM_SETTINGS.vibrationEnabled;
  }
  if ('silentModeAlarmEnabled' in migrated && typeof migrated.silentModeAlarmEnabled !== 'boolean') {
    migrated.silentModeAlarmEnabled = DEFAULT_JAMAAT_ALARM_SETTINGS.silentModeAlarmEnabled;
  }
  if ('reminderDurationSeconds' in migrated && !isValidDuration(migrated.reminderDurationSeconds)) {
    migrated.reminderDurationSeconds = DEFAULT_JAMAAT_ALARM_SETTINGS.durationSeconds;
  }
  if ('remindBeforeMinutes' in migrated && !isValidLeadMinutes(migrated.remindBeforeMinutes)) {
    migrated.remindBeforeMinutes = DEFAULT_JAMAAT_ALARM_SETTINGS.leadMinutes;
  }
  if ('criticalAlertsEnabled' in migrated && typeof migrated.criticalAlertsEnabled !== 'boolean') {
    migrated.criticalAlertsEnabled = DEFAULT_JAMAAT_ALARM_SETTINGS.criticalAlertsEnabled;
  }
  return migrated as Partial<AppSettings>;
}

/**
 * Generates a stable, unique reminder ID for a specific mosque, prayer, and occurrence timestamp.
 */
export function buildReminderId(
  placeId: string,
  prayer: PrayerName,
  timestamp: number,
): string {
  return `${JAMAAT_REMINDER_PREFIX}${encodeURIComponent(placeId)}:${prayer}:${timestamp}`;
}

export function buildTestReminderId(timestamp = Date.now()): string {
  return `${JAMAAT_TEST_PREFIX}${timestamp}`;
}

/**
 * Returns the bundled iOS .caf notification sound filename (strictly < 30 seconds).
 */
export function getIosSoundName(durationSeconds: ReminderDurationSeconds): string {
  switch (durationSeconds) {
    case 5:
      return 'jamaat_reminder_5s.caf';
    case 15:
      return 'jamaat_reminder_15s.caf';
    case 30:
    default:
      return 'jamaat_reminder_29s.caf';
  }
}

export function buildIosSettingsSignature(
  settings: JamaatAlarmSettings,
): string {
  return [
    settings.soundEnabled ? 's1' : 's0',
    settings.vibrationEnabled ? 'v1' : 'v0',
    settings.durationSeconds,
    settings.leadMinutes,
    settings.criticalAlertsEnabled ? 'c1' : 'c0',
  ].join(':');
}

export function formatReminderCopy(
  prayerLabel: string,
  leadMinutes: number,
  mosqueName?: string,
): { title: string; body: string } {
  const cleanMosque = mosqueName?.trim();
  return {
    title: cleanMosque
      ? `${prayerLabel} Jamaat · ${cleanMosque}`
      : `${prayerLabel} Jamaat Reminder`,
    body: `${prayerLabel} ki Jamaat mein sirf ${leadMinutes} minutes baaki hain. Namaz ke liye tayyar ho jaiye!`,
  };
}
