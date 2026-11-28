import {PrayerName} from '../types';
import {findPrayer, PRAYERS} from './prayerConfig';

export type ExtractedPrayerTiming={prayer:PrayerName;azaan:string;jamaat:string};
export type OcrLine={text:string;top?:number;left?:number};
const TIME_RE=/(?<!\d)(?:0?\d|1\d|2[0-3])\s*[:.]\s*[0-5]\d\s*(?:AM|PM)?\b/gi;
const timesIn=(text:string)=>text.match(TIME_RE)?.map(x=>x.replace(/\s+/g,' ').replace('.',':').trim())??[];

export function parsePrayerTimings(lines:OcrLine[]):ExtractedPrayerTiming[]{
  const found=new Map<PrayerName,number>();
  lines.forEach((line,i)=>{const p=findPrayer(line.text);if(p&&!found.has(p))found.set(p,i);});
  if(found.size===0)return [];
  const ordered=PRAYERS.map(p=>p.name);
  const result=ordered.map(prayer=>({prayer,azaan:'',jamaat:''}));
  const used=new Set<string>();
  for(const [prayer,index] of found){
    const line=lines[index]; const local=[line,...[index-1,index+1,index+2].filter(i=>i>=0&&i<lines.length).map(i=>lines[i])];
    let candidates=local.flatMap(l=>timesIn(l.text).map(time=>({time,offset:local.indexOf(l),line:l})));
    candidates=candidates.filter(c=>!used.has(`${c.line.text}|${c.time}`));
    // Nearby labels provide stronger evidence than proximity alone.
    const az=local.flatMap(l=>{const ts=timesIn(l.text);return /AZAAN|ADHAN|AZAN/i.test(l.text)?ts:[]})[0];
    const jam=local.flatMap(l=>{const ts=timesIn(l.text);return /JAMAAT|JAMAT|IQAMAH|IQAMA/i.test(l.text)?ts:[]})[0];
    let a=az??'',j=jam??'';
    if(!a&&!j&&candidates.length>=2&&candidates[0].offset===0){a=candidates[0].time;j=candidates[1].time;}
    else if(!a&&!j&&candidates.length===2){a=candidates[0].time;j=candidates[1].time;}
    else if(!a&&candidates.length===1)a=candidates[0].time;
    const target=result.find(x=>x.prayer===prayer)!;target.azaan=a;target.jamaat=j;
    candidates.filter(c=>c.time===a||c.time===j).forEach(c=>used.add(`${c.line.text}|${c.time}`));
  }
  return result;
}

export function getOcrLines(result:any):OcrLine[]{
  const lines:OcrLine[]=[];
  for(const block of result?.blocks??[])for(const line of block?.lines??[]){
    const box=line?.frame??line?.boundingBox;
    lines.push({text:line?.text??'',top:box?.y??box?.top,left:box?.x??box?.left});
  }
  if(lines.length)return lines;
  return String(result?.text??'').split(/\r?\n/).map(text=>({text})).filter(x=>x.text.trim());
}
