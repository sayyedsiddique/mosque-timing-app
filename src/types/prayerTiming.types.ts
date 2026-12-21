export type CityPrayerKey =
  | 'subhaSadiq'
  | 'tuluAftab'
  | 'zawal'
  | 'asr'
  | 'maghrib'
  | 'isha';

export type PrayerCalculationConfig = {
  /** AlAdhan calculation method ID (1 = University of Islamic Sciences, Karachi). */
  method: number;
  /** AlAdhan juristic school ID (0 = Shafi, 1 = Hanafi). */
  school: number;
};

export type CityPrayerTimingRecord = {
  id: string;
  cacheKey: string;
  cityName: string;
  latitude: number;
  longitude: number;
  /** Calendar date in the location's timezone formatted as YYYY-MM-DD. */
  date: string;
  year: number;
  /** 1-indexed month (1-12). */
  month: number;
  timezone: string;
  calculationMethod: number;
  school: number;
  fajr: string;
  sunrise: string;
  zawal: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  updatedAt: string;
};

export type PrayerTimingDisplayItem = {
  key: CityPrayerKey;
  englishName: string;
  arabicUrduName: string;
  rawTime: string;
  /** 12-hour clock time without AM/PM suffix, or "—" if unavailable. */
  formattedTime: string;
  /** "AM", "PM", or empty string when unavailable. */
  period: 'AM' | 'PM' | '';
  /** Full readable time string e.g. "5:33 AM", or "—". */
  displayTime: string;
};

export type AlAdhanTimingsMap = {
  Fajr?: string;
  Sunrise?: string;
  Dhuhr?: string;
  Asr?: string;
  Maghrib?: string;
  Isha?: string;
};

export type AlAdhanDayData = {
  timings?: AlAdhanTimingsMap;
  date?: {
    gregorian?: {
      date?: string; // DD-MM-YYYY
      day?: string;
      month?: { number?: number };
      year?: string;
    };
  };
  meta?: {
    timezone?: string;
    latitude?: number;
    longitude?: number;
    method?: { id?: number };
    school?: string;
  };
};

export type AlAdhanCalendarResponse = {
  code?: number;
  status?: string;
  data?: AlAdhanDayData[];
};

export type CityPrayerTimingsStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'error'
  | 'unavailable';

export type FetchMonthlyPrayerTimingsParams = {
  latitude: number;
  longitude: number;
  year: number;
  month: number;
  method?: number;
  school?: number;
  cityName?: string;
};
