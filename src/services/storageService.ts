import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeLanguage } from '../i18n/languages';
import {AppSettings, PrayerTiming} from '../types';
import {migrateAppSettings} from '../utils/jamaatSettings';
import {Coordinates} from './locationService';
type StoredSettings = Omit<AppSettings, 'themeMode'> & Partial<Pick<AppSettings, 'themeMode'>>;
const FAV='@mosque/favorites',SET='@mosque/settings',TIMINGS='@mosque/prayer-timings',LOCATION_PERMISSION='@mosque/location-permission-granted';
const LAST_PROCESSED_LOCATION='@mosque/last-processed-location';
export async function loadFavorites():Promise<string[]>{try{return JSON.parse((await AsyncStorage.getItem(FAV))||'[]');}catch{return [];}}
export async function saveFavorites(ids:string[]){await AsyncStorage.setItem(FAV,JSON.stringify(ids));}
export async function loadSettings():Promise<StoredSettings|null>{try{const v=await AsyncStorage.getItem(SET);if(!v)return null;const parsed=migrateAppSettings(JSON.parse(v)) as StoredSettings;return {...parsed,language:normalizeLanguage(parsed.language)};}catch{return null;}}
export async function saveSettings(s:StoredSettings){await AsyncStorage.setItem(SET,JSON.stringify(s));}
export async function hasSavedLocationPermission():Promise<boolean>{try{return (await AsyncStorage.getItem(LOCATION_PERMISSION))==='true';}catch{return false;}}
export async function saveLocationPermission(granted:boolean):Promise<void>{await AsyncStorage.setItem(LOCATION_PERMISSION,granted?'true':'false');}
export async function loadLastProcessedLocation():Promise<Coordinates|null>{try{const value=await AsyncStorage.getItem(LAST_PROCESSED_LOCATION);return value?JSON.parse(value) as Coordinates:null;}catch{return null;}}
export async function saveLastProcessedLocation(location:Coordinates):Promise<void>{await AsyncStorage.setItem(LAST_PROCESSED_LOCATION,JSON.stringify(location));}
export async function loadMosqueTimings():Promise<Record<string,{prayerTimings:PrayerTiming[];lastUpdated:string}>>{try{return JSON.parse((await AsyncStorage.getItem(TIMINGS))||'{}');}catch{return {};}}
export async function saveMosqueTimings(placeId:string,prayerTimings:PrayerTiming[]):Promise<void>{const all=await loadMosqueTimings();all[placeId]={prayerTimings,lastUpdated:new Date().toISOString()};await AsyncStorage.setItem(TIMINGS,JSON.stringify(all));}

export async function loadRozaDays(seasonId: string): Promise<unknown> {
  const value = await AsyncStorage.getItem(`@mosque/roza/${seasonId}`);
  return value ? JSON.parse(value) : [];
}

export async function saveRozaDays(seasonId: string, days: number[]) {
  await AsyncStorage.setItem(`@mosque/roza/${seasonId}`, JSON.stringify(days));
}
