export type PrayerName =
  | 'Fajr'
  | 'Dhuhr'
  | 'Asr'
  | 'Maghrib'
  | 'Isha'
  | 'Jummah';
export type Language = 'en' | 'hi' | 'ur';
export type PrayerTiming = {
  prayer: PrayerName;
  azaan: string;
  jamaat: string;
};
export type Mosque = {
  placeId: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  isVerified: boolean;
  timingAvailable: boolean;
  lastUpdated?: string;
  prayerTimings: PrayerTiming[];
};
export type AppSettings = {
  language: Language;
  radiusKm: number;
  notificationsEnabled: boolean;
};
export type DemoNotification = {
  id: string;
  title: string;
  message: string;
  time: string;
};

export interface NearbyMosqueParams {
  lat: number;
  lng: number;
  radiusKm: number;
  discover: boolean;
}
