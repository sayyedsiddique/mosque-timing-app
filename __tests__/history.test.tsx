import React from 'react';
import { FlatList, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '../src/api/apiInstance';
import { HistoryScreen } from '../src/screens/HistoryScreen';
import { HistoryDetailsScreen } from '../src/screens/HistoryDetailsScreen';
import { loadContributions } from '../src/services/contributionHistory';

jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../src/store/AppContext', () => ({
  useApp: () => ({
    registration: { status: 'ready', user: { id: 'a/b' } },
    settings: { language: 'en' },
  }),
}));
const entry = {
  historyId: '123',
  updatedAt: '2026-12-07T10:05:00.000Z',
  mosque: {
    mosqueId: 'm',
    placeId: 'p',
    name: 'Example Mosque',
    address: null,
    latitude: null,
    longitude: null,
  },
  prayerSchedule: {
    mosqueName: 'Example Mosque',
    timezone: 'Asia/Kolkata',
    prayerTimes: [
      {
        namazName: 'fajr',
        azaan: '05:00',
        jamaat: '05:15',
        isAzaanEstimated: false,
      },
    ],
    jummaTimes: [],
    effectiveFrom: '2026-12-07',
    effectiveUntil: null,
    source: 'USER',
    imageUrl: null,
    remarks: null,
  },
};
afterEach(() => jest.restoreAllMocks());

test('History loads server pages for the registered user and deduplicates history IDs', async () => {
  jest.useFakeTimers();
  const client = new QueryClient();
  const get = jest
    .spyOn(api, 'get')
    .mockResolvedValueOnce({ data: { data: [entry], nextCursor: 'next' } })
    .mockResolvedValueOnce({
      data: { data: [entry, { ...entry, historyId: '124' }], nextCursor: null },
    });
  let renderer!: ReactTestRenderer;
  try {
    await act(async () => {
      renderer = create(
        <QueryClientProvider client={client}>
          <HistoryScreen
            {...({} as React.ComponentProps<typeof HistoryScreen>)}
          />
        </QueryClientProvider>,
      );
    });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(20);
    });
    expect(get).toHaveBeenCalledWith(
      '/users/a%2Fb/history',
      expect.objectContaining({ params: { limit: 20 } }),
    );
    const list = () => renderer.root.findByType(FlatList).props;
    expect(list().data).toEqual([entry]);
    await act(async () => {
      list().onEndReached();
      await jest.advanceTimersByTimeAsync(20);
    });
    expect(get).toHaveBeenLastCalledWith(
      '/users/a%2Fb/history',
      expect.objectContaining({ params: { limit: 20, cursor: 'next' } }),
    );
    expect(list().data).toHaveLength(2);
    list().onEndReached();
    expect(get).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => renderer?.unmount());
    client.clear();
    jest.useRealTimers();
  }
});
test('History details use returned rows only and tolerate null image and address', async () => {
  let renderer!: ReactTestRenderer;
  const props = {
    route: { params: { contribution: entry } },
  } as unknown as React.ComponentProps<typeof HistoryDetailsScreen>;
  await act(async () => {
    renderer = create(<HistoryDetailsScreen {...props} />);
  });
  const labels = renderer.root
    .findAllByType(Text)
    .map(node => node.props.children);
  expect(labels).toEqual(
    expect.arrayContaining(['Example Mosque', 'Fajr', '5:00 AM', '5:15 AM']),
  );
  expect(labels).not.toContain('Isha');
  expect(labels).not.toContain('Uploaded image');
  await act(async () => renderer.unmount());
});
test('invalid history responses trigger retry UI instead of empty history', async () => {
  jest.spyOn(api, 'get').mockResolvedValue({ data: { data: null } });
  await expect(loadContributions('a')).rejects.toThrow('Invalid history');
});
