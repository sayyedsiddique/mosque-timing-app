import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HomeScreen } from '../src/screens/HomeScreen';
import { HomeTabSelector } from '../src/components/home/HomeTabSelector';
import { RamazanScreen } from '../src/screens/ramazan/RamazanScreen';
import { RamazanEssentials } from '../src/components/ramazan/RamazanEssentials';
import { RamazanCalendar } from '../src/components/ramazan/RamazanCalendar';
import { getRamazanConfig } from '../src/services/ramazanService';
import { getNearbyMosques } from '../src/api/mosqueApis/mosqueApis';

jest.mock('../src/store/AppContext', () => {
  const setMosques = jest.fn();
  return {
    useApp: () => ({
      setMosques,
      settings: { language: 'en', radiusKm: 5 },
      favorites: [],
      coordinates: { latitude: 19, longitude: 73 },
    }),
  };
});

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
}));
jest.mock('../src/services/reverseGeocoding', () => ({
  getLocationDetails: jest.fn(async () => ({
    address: 'Manikonda Road',
    city: 'Hyderabad',
  })),
}));

jest.mock('../src/services/ramazanService', () => ({
  ...jest.requireActual('../src/services/ramazanService'),
  getRamazanConfig: jest.fn(
    jest.requireActual('../src/services/ramazanService').getRamazanConfig,
  ),
}));

test('switches Home content in place, opens the calendar, and restores Nearby when disabled', async () => {
  const navigation = { navigate: jest.fn() };
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const home = () => (
    <QueryClientProvider client={client}>
      <HomeScreen
        {...({ navigation } as unknown as React.ComponentProps<
          typeof HomeScreen
        >)}
      />
    </QueryClientProvider>
  );
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  try {
    await act(async () => {
      renderer = ReactTestRenderer.create(home());
    });
    expect(renderer.root.findAllByType(HomeTabSelector)).toHaveLength(0);
    expect(renderer.root.findAllByType(RamazanScreen)).toHaveLength(0);
    const config = { ...getRamazanConfig(), showHomeTabs: true };
    jest.mocked(getRamazanConfig).mockReturnValue(config);
    await act(async () => renderer.update(home()));
    const selector = () => renderer.root.findByType(HomeTabSelector);
    expect(selector().props.value).toBe('nearby');
    expect(renderer.root.findAllByType(RamazanScreen)).toHaveLength(0);
    await act(async () => selector().props.onChange('ramazan'));
    expect(renderer.root.findByType(RamazanScreen)).toBeDefined();
    await act(async () =>
      renderer.root
        .findByType(RamazanEssentials)
        .props.onSelect('ramazanCalendar'),
    );
    expect(renderer.root.findByType(RamazanCalendar).props.city).toBe(
      'Hyderabad',
    );
    expect(getNearbyMosques).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).not.toHaveBeenCalled();
    jest
      .mocked(getRamazanConfig)
      .mockReturnValue({ ...config, isEnabled: false });
    await act(async () => renderer.update(home()));
    expect(renderer.root.findAllByType(RamazanScreen)).toHaveLength(0);
    expect(renderer.root.findAllByType(HomeTabSelector)).toHaveLength(0);
    jest.mocked(getRamazanConfig).mockReturnValue(config);
    await act(async () => renderer.update(home()));
    expect(selector().props.value).toBe('nearby');
  } finally {
    await act(async () => renderer?.unmount());
    client.clear();
  }
});
