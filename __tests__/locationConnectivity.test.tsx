import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../src/config/queryClient';
import { AppProvider, useApp } from '../src/store/AppContext';
import * as location from '../src/services/locationService';

let app: ReturnType<typeof useApp>;
let renderer: ReactTestRenderer;
let notify: (state: NetInfoState) => void;
const offline = {
  isConnected: true,
  isInternetReachable: false,
} as NetInfoState;
const online = { isConnected: true, isInternetReachable: true } as NetInfoState;
function Probe() {
  app = useApp();
  return null;
}
async function mount(network = offline) {
  jest.spyOn(location, 'hasLocationPermission').mockResolvedValue(true);
  jest.mocked(NetInfo.fetch).mockResolvedValue(network);
  jest.mocked(NetInfo.addEventListener).mockImplementation(listener => {
    notify = listener;
    return jest.fn();
  });
  await act(async () => {
    renderer = create(
      <QueryClientProvider client={queryClient}>
        <AppProvider>
          <Probe />
        </AppProvider>
      </QueryClientProvider>,
    );
  });
}
afterEach(async () => {
  await act(async () => renderer?.unmount());
  queryClient.clear();
  jest.restoreAllMocks();
});
test('offline location timeout retries once when internet returns', async () => {
  const fix = jest
    .spyOn(location, 'getCurrentLocation')
    .mockRejectedValueOnce({ code: 3 })
    .mockResolvedValue({ latitude: 20, longitude: 70, accuracy: 20 });
  await mount();
  expect(app.gateState).toBe('offline');
  await act(async () => app.allowLocation());
  expect(fix).toHaveBeenCalledTimes(1);
  await act(async () => {
    notify(online);
  });
  expect(fix).toHaveBeenCalledTimes(2);
  expect(app.gateState).toBe('ready');
});
test('permission denial still takes priority offline', async () => {
  jest.spyOn(location, 'getCurrentLocation').mockRejectedValue({ code: 1 });
  await mount();
  expect(app.gateState).toBe('permission');
});
test('an offline location fix still allows cached data', async () => {
  jest
    .spyOn(location, 'getCurrentLocation')
    .mockResolvedValue({ latitude: 20, longitude: 70, accuracy: 20 });
  await mount();
  expect(app.gateState).toBe('ready');
});
test('an online timeout keeps the location error', async () => {
  jest.spyOn(location, 'getCurrentLocation').mockRejectedValue({ code: 3 });
  await mount(online);
  expect(app.gateState).toBe('unavailable');
});

test('iOS retries a timed-out fix without waiting for another permission prompt', async () => {
  const geo = require('@react-native-community/geolocation');
  geo.requestAuthorization.mockClear();
  jest
    .spyOn(location, 'getCurrentLocation')
    .mockRejectedValueOnce({ code: 3 })
    .mockResolvedValue({ latitude: 20, longitude: 70 });
  await mount(online);
  expect(app.gateState).toBe('unavailable');
  await act(async () => app.allowLocation());
  expect(geo.requestAuthorization).not.toHaveBeenCalled();
  expect(app.gateState).toBe('ready');
});

test.each(['undetermined', 'denied', 'granted'])(
  'iOS only prompts for an undecided permission (%s)',
  async status => {
    const { NativeModules } = require('react-native');
    const geo = require('@react-native-community/geolocation');
    geo.requestAuthorization.mockClear();
    NativeModules.SalahLocationPermission.foregroundPermission.mockResolvedValueOnce(
      status,
    );
    expect(await location.requestLocationPermission()).toBe(
      status !== 'denied',
    );
    expect(geo.requestAuthorization).toHaveBeenCalledTimes(
      status === 'undetermined' ? 1 : 0,
    );
  },
);
