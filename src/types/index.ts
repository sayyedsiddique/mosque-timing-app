import type { ThemeMode } from '../theme';

export type PrayerName =
  | 'Fajr'
  | 'Dhuhr'
  | 'Asr'
  | 'Maghrib'
  | 'Isha'
  | 'Jummah';
export type Language =
  | 'en'
  | 'ur'
  | 'en-translit'
  | 'ar'
  | 'hi'
  | 'mr'
  | 'gu'
  | 'ta'
  | 'bn'
  | 'ml'
  | 'mni'
  | 'as';
export type PrayerTiming = {
  prayer: PrayerName;
  azaan: string;
  jamaat: string;
};
export type Mosque = {
  photoUrl?: string | null;
  imageUrl?: string | null;
  mosqueId?: string | null;
  timezone?: string;
  effectiveFrom?: string;
  effectiveUntil?: string | null;
  placeId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  isVerified: boolean;
  timingAvailable: boolean;
  lastUpdated?: string;
  updatedBy?: string | { username?: string } | null;
  prayerTimings: PrayerTiming[];
};
export type AppSettings = {
  themeMode: ThemeMode;
  language: Language;
  radiusKm: number;
  notificationsEnabled: boolean;
  jamaatEnabled?: boolean;
  journeyMonitoring?: boolean;
  reminderSoundEnabled?: boolean;
  reminderVibrationEnabled?: boolean;
  silentModeAlarmEnabled?: boolean;
  reminderDurationSeconds?: 5 | 15 | 30;
  remindBeforeMinutes?: 5 | 10 | 15;
  criticalAlertsEnabled?: boolean;
  /** Optional AlAdhan calculation method preference (defaults to 1 = Karachi). */
  prayerCalculationMethod?: number;
  /** Optional AlAdhan Asr school preference (defaults to 1 = Hanafi). */
  prayerSchool?: number;
};
export interface NearbyMosqueParams {
  lat: number;
  lng: number;
  radiusKm: number;
  discover: boolean;
}

export interface PrayerTime {
  azaan: string;
  jamaat: string;
  isAzaanEstimated: boolean;
}

export interface JummaTime extends PrayerTime {
  sequence: number;
}

export interface UpdateMosquePrayerTimingsPayload {
  mosqueId: string | null;
  placeId: string;
  mosqueName: string;
  timezone: string;
  prayerTimes: {
    fajr: PrayerTime;
    dhuhr: PrayerTime;
    asr: PrayerTime;
    maghrib: PrayerTime;
    isha: PrayerTime;
  };
  jummaTimes: JummaTime[];
  effectiveFrom: string;
  effectiveUntil: string | null;
  source: string;
  imageUrl: string | null;
  remarks: string | null;
}
