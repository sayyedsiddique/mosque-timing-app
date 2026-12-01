import NetInfo from '@react-native-community/netinfo';
import apiInstance from '../src/api/apiInstance';
import {
  getDrivingRoute,
  OfflineRouteError,
  RouteEndpointUnavailableError,
  validCoordinates,
} from '../src/api/routeApis/drivingRoute';

const origin = { latitude: 38.5, longitude: -120.2 };
const destination = { latitude: 43.252, longitude: -126.453 };

afterEach(() => jest.restoreAllMocks());

it('uses the server distance and duration and decodes the complete route', async () => {
  const post = jest.spyOn(apiInstance, 'post').mockResolvedValue({
    data: {
      route: {
        distanceMeters: 12345,
        duration: '420.25s',
        encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
      },
    },
  });
  const { signal } = new AbortController();

  await expect(getDrivingRoute(origin, destination, signal)).resolves.toEqual({
    distanceMeters: 12345,
    durationSeconds: 420.25,
    points: [origin, { latitude: 40.7, longitude: -120.95 }, destination],
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith(
    '/mosques/route',
    { origin, destination },
    { signal },
  );
});

it('distinguishes no route from a failed response', async () => {
  jest
    .spyOn(apiInstance, 'post')
    .mockResolvedValueOnce({ data: { route: null } })
    .mockResolvedValueOnce({
      data: {
        route: { distanceMeters: 100, duration: '120s', encodedPolyline: '_' },
      },
    });
  const { signal } = new AbortController();

  await expect(
    getDrivingRoute(origin, destination, signal),
  ).resolves.toBeNull();
  await expect(getDrivingRoute(origin, destination, signal)).rejects.toThrow(
    'Invalid route polyline',
  );
});

it('does not send a request when the device is offline', async () => {
  jest.spyOn(NetInfo, 'fetch').mockResolvedValueOnce({
    type: 'none',
    isConnected: false,
    isInternetReachable: false,
    details: null,
  } as Awaited<ReturnType<typeof NetInfo.fetch>>);
  const post = jest.spyOn(apiInstance, 'post');

  await expect(
    getDrivingRoute(origin, destination, new AbortController().signal),
  ).rejects.toBeInstanceOf(OfflineRouteError);
  expect(post).not.toHaveBeenCalled();
});

it('accepts zero coordinates and rejects missing or out-of-range values', () => {
  expect(validCoordinates({ latitude: 0, longitude: 0 })).toBe(true);
  expect(validCoordinates(null)).toBe(false);
  expect(validCoordinates({ latitude: 91, longitude: 0 })).toBe(false);
  expect(validCoordinates({ latitude: 0, longitude: NaN })).toBe(false);
});

it('identifies a missing backend route endpoint', async () => {
  jest.spyOn(apiInstance, 'post').mockRejectedValue({
    isAxiosError: true,
    response: { status: 404 },
  });
  await expect(
    getDrivingRoute(origin, destination, new AbortController().signal),
  ).rejects.toBeInstanceOf(RouteEndpointUnavailableError);
});
