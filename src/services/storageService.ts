import AsyncStorage from '@react-native-async-storage/async-storage';
import {AppSettings, PrayerTiming} from '../types';
const FAV='@mosque/favorites',SET='@mosque/settings',TIMINGS='@mosque/prayer-timings';
export async function loadFavorites():Promise<string[]>{try{return JSON.parse((await AsyncStorage.getItem(FAV))||'[]');}catch{return [];}}
export async function saveFavorites(ids:string[]){await AsyncStorage.setItem(FAV,JSON.stringify(ids));}
export async function loadSettings():Promise<AppSettings|null>{try{const v=await AsyncStorage.getItem(SET);return v?JSON.parse(v):null;}catch{return null;}}
export async function saveSettings(s:AppSettings){await AsyncStorage.setItem(SET,JSON.stringify(s));}
export async function loadMosqueTimings():Promise<Record<string,{prayerTimings:PrayerTiming[];lastUpdated:string}>>{try{return JSON.parse((await AsyncStorage.getItem(TIMINGS))||'{}');}catch{return {};}}
export async function saveMosqueTimings(placeId:string,prayerTimings:PrayerTiming[]):Promise<void>{const all=await loadMosqueTimings();all[placeId]={prayerTimings,lastUpdated:new Date().toISOString()};await AsyncStorage.setItem(TIMINGS,JSON.stringify(all));}
