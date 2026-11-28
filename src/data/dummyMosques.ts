import {Mosque} from '../types';
// Fictional demo records only. Not actual locations or verified prayer times.
const times=[{prayer:'Fajr',azaan:'05:05 AM',jamaat:'05:30 AM'},{prayer:'Dhuhr',azaan:'12:25 PM',jamaat:'01:15 PM'},{prayer:'Asr',azaan:'04:05 PM',jamaat:'04:30 PM'},{prayer:'Maghrib',azaan:'06:18 PM',jamaat:'06:23 PM'},{prayer:'Isha',azaan:'07:35 PM',jamaat:'08:00 PM'}] as const;
export const DUMMY_MOSQUES:Mosque[]=[
{placeId:'demo-001',name:'Masjid Al-Noor',address:'Demo Street, Tolichowki, Hyderabad',latitude:17.3991,longitude:78.4132,distanceKm:0.25,isVerified:true,timingAvailable:true,lastUpdated:'Today',prayerTimings:[...times]},
{placeId:'demo-002',name:'Masjid Bilal',address:'Demo Colony, Mehdipatnam, Hyderabad',latitude:17.3952,longitude:78.4160,distanceKm:0.55,isVerified:true,timingAvailable:true,lastUpdated:'Yesterday',prayerTimings:[...times]},
{placeId:'demo-003',name:'Masjid-e-Rahman',address:'Demo Lane, Shaikpet, Hyderabad',latitude:17.4050,longitude:78.4140,distanceKm:0.72,isVerified:false,timingAvailable:true,lastUpdated:'Pending verification',prayerTimings:[...times]},
{placeId:'demo-004',name:'Masjid Ibrahim',address:'Demo Road, Tolichowki, Hyderabad',latitude:17.4020,longitude:78.4190,distanceKm:0.95,isVerified:true,timingAvailable:true,lastUpdated:'2 days ago',prayerTimings:[...times]},
{placeId:'demo-005',name:'Masjid Usman',address:'Demo Area, Hyderabad',latitude:17.4100,longitude:78.4200,distanceKm:1.35,isVerified:false,timingAvailable:false,prayerTimings:[]},
{placeId:'demo-006',name:'Masjid-e-Fatima',address:'Demo Nagar, Hyderabad',latitude:17.3880,longitude:78.4080,distanceKm:1.65,isVerified:true,timingAvailable:true,lastUpdated:'Today',prayerTimings:[...times]},
];
