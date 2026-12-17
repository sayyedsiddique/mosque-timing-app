import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import apiInstance from '../src/api/apiInstance';
import { getNearbyMosques } from '../src/api/mosqueApis/mosqueApis';
import { nextJamaat } from '../src/utils/nextJamaat';
import { HomeScreen } from '../src/screens/HomeScreen';

jest.mock('../src/hooks/useJamaatClock', () => ({
  useJamaatClock: () => new Date('2026-12-16T11:05:00Z'),
}));
jest.mock('../src/store/AppContext', () => ({
  useApp: () => ({
    setMosques: jest.fn(),
    settings: { language: 'en', radiusKm: 5 },
    favorites: [],
    coordinates: { latitude: 19, longitude: 73 },
  }),
}));
jest.mock('../src/services/reverseGeocoding', () => ({
  getLocationDetails: async () => null,
}));

async function nearby() {
  const data = [2, 1].map(distanceKm => ({
    placeId: String(distanceKm),
    name: 'Masjid ' + distanceKm,
    distanceKm,
    prayerSchedule: {
      timezone: 'Asia/Kolkata',
      effectiveFrom: '2026-12-01',
      effectiveUntil: null,
      prayerTimes: {
        asr: { azaan: '16:30', jamaat: distanceKm === 1 ? '16:45' : '16:40' },
        fajr: { jamaat: '05:15' },
        dhuhr: { jamaat: '13:30' },
        maghrib: { jamaat: '18:10' },
        isha: { jamaat: '20:00' },
        jumma: [{ jamaat: '13:00' }, { jamaat: '13:45' }],
      },
    },
  }));
  jest.spyOn(apiInstance, 'get').mockResolvedValueOnce({ data: { data } });
  return getNearbyMosques({ lat: 19, lng: 73, radiusKm: 5, discover: true });
}
afterEach(() => {
  jest.restoreAllMocks();
});

test.each([
  [true, 'Masjid 1', '04:45 PM'],
  [false, 'Masjid 2', '04:40 PM'],
] as const)(
  'Home selects the nearest available jamaat when first mosque has timings: %s',
  async (hasTimings, name, time) => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity } },
    });
    const rows = await nearby();
    if (!hasTimings) rows.find(row => row.distanceKm === 1)!.prayerTimings = [];
    client.setQueryData(['getNearbyMosques', 19, 73, 5], rows);
    let renderer!: ReactTestRenderer;
    try {
      await act(async () => {
        renderer = create(
          <QueryClientProvider client={client}>
            <HomeScreen
              {...({ navigation: {} } as React.ComponentProps<
                typeof HomeScreen
              >)}
            />
          </QueryClientProvider>,
        );
      });
      const labels = renderer.root
        .findAllByType(Text)
        .map(node => node.props.children);
      expect(labels.filter(label => label === time)).toHaveLength(2);
      expect(labels.filter(label => label === name)).toHaveLength(2);
      expect(labels).toContain('04:40 PM');
    } finally {
      await act(async () => renderer?.unmount());
      client.clear();
    }
  },
);

test('uses mosque local time, multiple Friday services, midnight rollover and validity dates', async () => {
  const [mosque] = await nearby();
  const at = (date: string) => nextJamaat(mosque, new Date(date + '+05:30'));
  expect(at('2026-12-16T16:40')?.prayer).toBe('Maghrib');
  expect(at('2026-12-18T13:05')).toEqual({
    prayer: 'Jummah',
    time: '01:45 PM',
    tomorrow: false,
  });
  expect(at('2026-12-16T20:05')).toEqual({
    prayer: 'Fajr',
    time: '05:15 AM',
    tomorrow: true,
  });
  expect(at('2026-12-17T00:01')?.tomorrow).toBe(false);
  mosque.effectiveUntil = '2026-12-16';
  expect(at('2026-12-16T20:05')).toBeNull();
  mosque.prayerTimings = [];
  expect(at('2026-12-16T10:00')).toBeNull();
});
