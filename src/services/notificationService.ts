import {Mosque} from '../types';
// Mock adapter only: this function does not schedule native OS notifications.
export function selectNotificationMosque(mosques:Mosque[],favoriteIds:string[],radiusKm:number):Mosque|null{
 const eligible=mosques.filter(m=>m.distanceKm<=radiusKm&&m.timingAvailable&&m.isVerified);
 const favorite=eligible.filter(m=>favoriteIds.includes(m.placeId)).sort((a,b)=>a.distanceKm-b.distanceKm)[0];
 return favorite??eligible.sort((a,b)=>a.distanceKm-b.distanceKm)[0]??null;
}
export async function scheduleJamaatNotifications(_mosque:Mosque|null){return {scheduled:false as const,reason:'Mock only: native notification scheduling is not configured.'};}
export async function cancelJamaatNotifications():Promise<void>{}
