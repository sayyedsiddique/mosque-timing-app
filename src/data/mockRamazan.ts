import type { Coordinates } from '../services/locationService';
import type {
  RamazanConfig,
  RamazanData,
  RamazanVenue,
} from '../types/ramazan';
import { addDays, dateKey } from '../utils/ramazanUtils';

const timeZone = 'Asia/Kolkata';

export function mockRamazanConfig(now: number): RamazanConfig {
  const month = dateKey(now, timeZone).slice(0, 7);
  const startDate = `${month}-01`;
  return {
    isEnabled: true,
    seasonId: `preview-${month}`,
    startDate,
    endDate: addDays(startDate, 29),
    totalDays: 30,
  };
}

export function mockRamazanData(
  config: RamazanConfig,
  coordinates?: Coordinates,
): RamazanData {
  const time = (date: string, clock: string) =>
    Date.parse(`${date}T${clock}:00+05:30`);
  const days = Array.from({ length: config.totalDays }, (_, index) => {
    const date = addDays(config.startDate, index);
    return {
      day: index + 1,
      date,
      sehri: time(date, '05:20') - index * 60_000,
      iftar: time(date, '18:30') + index * 60_000,
    };
  });
  const venue = (id: string, name: string, offset: number): RamazanVenue => ({
    id,
    name,
    address: 'Mumbai',
    latitude: (coordinates?.latitude ?? 19.076) - offset,
    longitude: coordinates?.longitude ?? 72.8777,
  });
  const central = venue('preview-central', 'Demo Central Masjid', 0.01);
  const garden = venue('preview-garden', 'Demo Garden Masjid', 0.02);
  const eidgah = venue('preview-eid', 'Demo Eidgah', 0.03);
  const today = dateKey(Date.now(), timeZone);
  const eventDate = config.endDate;
  const eidDate = addDays(eventDate, 1);
  return {
    source: 'mock',
    calendar: { city: 'Mumbai', timeZone, days },
    taraweeh: [
      {
        venue: central,
        time: time(today, '20:30'),
        rakats: 20,
        khatmDate: eventDate,
      },
      { venue: garden, time: time(today, '20:45'), rakats: 8 },
    ],
    iftar: [
      { venue: central, available: true },
      { venue: garden, available: true },
    ],
    khatm: [
      {
        venue: central,
        date: eventDate,
        day: config.totalDays,
        time: time(eventDate, '21:15'),
      },
    ],
    eid: [
      {
        venue: eidgah,
        jamaats: [time(eidDate, '07:00'), time(eidDate, '08:00')],
      },
    ],
  };
}
