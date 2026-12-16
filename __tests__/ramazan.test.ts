import {
  getRamazanConfig,
  getRamazanData,
} from '../src/services/ramazanService';
import { dateKey, nextRamazanEvent } from '../src/utils/ramazanUtils';
import { mockRamazanConfig, mockRamazanData } from '../src/data/mockRamazan';
import { loadRozaDays, saveRozaDays } from '../src/services/storageService';

const first = {
  day: 1,
  date: '2027-02-08',
  sehri: Date.parse('2027-02-08T05:30:00+05:30'),
  iftar: Date.parse('2027-02-08T18:30:00+05:30'),
};
const second = {
  day: 2,
  date: '2027-02-09',
  sehri: Date.parse('2027-02-09T05:29:00+05:30'),
};

test('switches from Sehri to Iftar to next-day Sehri at event boundaries', () => {
  const days = [first, second];
  expect(nextRamazanEvent(days, first.sehri - 1)).toMatchObject({
    kind: 'sehri',
    formatted: '00 : 00 : 01',
  });
  expect(nextRamazanEvent(days, first.sehri)).toMatchObject({
    kind: 'iftar',
    formatted: '13 : 00 : 00',
    progress: 0,
  });
  expect(nextRamazanEvent(days, first.iftar)).toMatchObject({
    kind: 'sehri',
    formatted: '10 : 59 : 00',
    progress: 0,
  });
  expect(nextRamazanEvent(days, second.sehri)).toBeNull();
  expect(nextRamazanEvent([], first.sehri)).toBeNull();
});

test('uses the calendar timezone across local midnight', () => {
  const utc = Date.parse('2027-02-08T18:30:00Z');
  expect(dateKey(utc - 1, 'Asia/Kolkata')).toBe('2027-02-08');
  expect(dateKey(utc, 'Asia/Kolkata')).toBe('2027-02-09');
});

test.each([29, 30] as const)(
  'builds all %i days in a preview calendar',
  totalDays => {
    const config = { ...mockRamazanConfig(first.sehri), totalDays };
    const calendar = mockRamazanData(config).calendar;
    expect(calendar?.days).toHaveLength(totalDays);
    expect(calendar?.days.at(-1)?.day).toBe(totalDays);
  },
);

test('never serves preview timings in production', async () => {
  const development = __DEV__;
  try {
    (globalThis as typeof globalThis & { __DEV__: boolean }).__DEV__ = false;
    expect(getRamazanConfig().isEnabled).toBe(false);
    const preview = mockRamazanConfig(first.sehri);
    expect(await getRamazanData(preview)).toMatchObject({
      source: 'verified',
      calendar: null,
      eid: [],
    });
  } finally {
    (globalThis as typeof globalThis & { __DEV__: boolean }).__DEV__ =
      development;
  }
});

test('stores tracker marks locally under the season', async () => {
  await saveRozaDays('season-1', [1, 3]);
  await saveRozaDays('season-2', [2]);
  expect(await loadRozaDays('season-1')).toEqual([1, 3]);
  await saveRozaDays('season-1', [3]);
  expect(await loadRozaDays('season-1')).toEqual([3]);
  expect(await loadRozaDays('season-2')).toEqual([2]);
});
