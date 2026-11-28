import {PrayerName} from '../types';

export const PRAYERS: {name:PrayerName; label:string; aliases:string[]}[] = [
  {name:'Fajr',label:'FAJAR',aliases:['FAJAR','FAJR','FJAR','FAJER','FAJIR']},
  {name:'Dhuhr',label:'JOHAR',aliases:['JOHAR','ZUHR','ZUHAR','DHUHR','ZOHAR','ZOHR']},
  {name:'Asr',label:'ASAR',aliases:['ASAR','ASR','ASER']},
  {name:'Maghrib',label:'MAGRIB',aliases:['MAGRIB','MAGHRIB','MAGREB','MAGRAB']},
  {name:'Isha',label:'ISHA',aliases:['ISHA','ISHAH','ESHA','ISYA']},
  {name:'Jummah',label:'JUMMA',aliases:['JUMMA','JUMAH','JUMA','JUMUAH']},
];

export function normalizeOcrText(value:string):string {
  return value.toUpperCase().replace(/[’']/g,'').replace(/[^A-Z0-9:/.\s]/g,' ').replace(/\s+/g,' ').trim();
}

export function findPrayer(text:string):PrayerName|undefined {
  const normalized=normalizeOcrText(text).replace(/[^A-Z0-9]/g,'');
  const matches=PRAYERS.filter(p=>p.aliases.some(alias=>normalized===alias || new RegExp(`(^|[^A-Z])${alias}([^A-Z]|$)`).test(normalizeOcrText(text))));
  return matches.length===1?matches[0].name:undefined;
}
