import type { Language, Mosque } from './index';

export interface RamazanConfig {
  isEnabled: boolean;
  seasonId: string;
  startDate: string;
  endDate: string;
  totalDays: 29 | 30;
}

export interface RamazanDay {
  day: number;
  date: string;
  hijriDate?: string;
  sehri?: number;
  iftar?: number;
}

export interface RamazanCalendarData {
  city: string;
  timeZone: string;
  days: RamazanDay[];
}

export type RamazanVenue = Pick<
  Mosque,
  'name' | 'address' | 'latitude' | 'longitude'
> & { id: string; placeId?: string };

export interface TaraweehMosque {
  venue: RamazanVenue;
  time: number;
  rakats?: number;
  khatmDate?: string;
}

export interface IftarArrangement {
  venue: RamazanVenue;
  available: true;
  details?: string;
}

export interface KhatmEvent {
  venue: RamazanVenue;
  date: string;
  day: number;
  time?: number;
}

export interface EidSchedule {
  venue: RamazanVenue;
  jamaats: number[];
}

export interface RamazanData {
  source: 'mock' | 'verified';
  calendar: RamazanCalendarData | null;
  taraweeh: TaraweehMosque[];
  iftar: IftarArrangement[];
  khatm: KhatmEvent[];
  eid: EidSchedule[];
}

export interface RamazanDua {
  id: string;
  title: Record<Language, string>;
  arabic: string;
  transliteration: string;
  translation: Record<Language, string>;
  reference: string;
  url: string;
}

export interface RozaTrackerData {
  completedDays: number[];
}
