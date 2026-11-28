import { DUMMY_MOSQUES } from '../data/dummyMosques';
import { Mosque } from '../types';
import {loadMosqueTimings, saveMosqueTimings} from './storageService';
const delay = () => new Promise<void>(resolve => setTimeout(resolve, 200));
export async function getNearbyMosques(radiusKm: number): Promise<Mosque[]> {
  await delay();
  const overrides=await loadMosqueTimings();
  return DUMMY_MOSQUES.filter(m => m.distanceKm <= radiusKm).map(m=>overrides[m.placeId]?{...m,...overrides[m.placeId],timingAvailable:true}:m).sort(
    (a, b) => a.distanceKm - b.distanceKm,
  );
}
export async function getMosqueDetails(
  placeId: string,
): Promise<Mosque | undefined> {
  await delay();
  const mosque=DUMMY_MOSQUES.find(m => m.placeId === placeId);
  if(!mosque)return undefined;
  const override=(await loadMosqueTimings())[placeId];
  return override?{...mosque,...override,timingAvailable:true}:mosque;
}

export async function updateMosquePrayerTimings(placeId:string,prayerTimings:Mosque['prayerTimings']):Promise<Mosque>{
  const mosque=await getMosqueDetails(placeId);
  if(!mosque)throw new Error('Mosque not found.');
  await saveMosqueTimings(placeId,prayerTimings);
  return {...mosque,prayerTimings,lastUpdated:new Date().toISOString(),timingAvailable:true};
}
