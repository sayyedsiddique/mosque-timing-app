/* global jest */

jest.mock('react-native-bootsplash', () => ({
  hide: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react-native-config', () => ({
  API_BEARER_TOKEN: 'test-token',
  NODE_API_BASE_URL: 'https://example.test',
  SEARCH_RADIUS_KM: '1',
}));

jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(async () => false),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-nitro-sqlite', () => {
  const rows = {
    _array: [],
    length: 0,
    item: () => undefined,
  };
  const result = { rows, rowsAffected: 0 };
  const transaction = async callback =>
    callback({ executeAsync: jest.fn(async () => result) });

  return {
    open: jest.fn(() => ({
      close: jest.fn(),
      executeAsync: jest.fn(async () => result),
      executeBatchAsync: jest.fn(async () => ({ rowsAffected: 0 })),
      transaction: jest.fn(transaction),
    })),
  };
});

jest.mock('@react-native-community/geolocation', () => ({
  setRNConfiguration: jest.fn(),
  requestAuthorization: jest.fn(success => success?.()),
  getCurrentPosition: jest.fn(success =>
    success({
      coords: {
        latitude: 40.7128,
        longitude: -74.006,
        accuracy: 20,
      },
      timestamp: Date.now(),
    }),
  ),
  watchPosition: jest.fn(() => 1),
  clearWatch: jest.fn(),
}));

jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));

jest.mock('react-native-share', () => ({
  open: jest.fn(),
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(),
}));

jest.mock('@react-native-ml-kit/text-recognition', () => ({
  recognize: jest.fn(),
}));

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    getDisplayedNotifications: jest.fn(async () => []),
    cancelDisplayedNotification: jest.fn(),
    getInitialNotification: jest.fn(async () => null),
    onForegroundEvent: jest.fn(() => () => {}),
    onBackgroundEvent: jest.fn(),
    getTriggerNotificationIds: jest.fn(async () => []),
    cancelTriggerNotifications: jest.fn(),
    getNotificationSettings: jest.fn(async () => ({
      authorizationStatus: 1,
      android: { alarm: 1 },
    })),
    requestPermission: jest.fn(),
    openAlarmPermissionSettings: jest.fn(),
    isChannelBlocked: jest.fn(async () => false),
    openNotificationSettings: jest.fn(),
    createChannel: jest.fn(),
    setNotificationCategories: jest.fn(async () => {}),
    createTriggerNotification: jest.fn(),
  },
  AndroidImportance: { HIGH: 4 },
  AndroidNotificationSetting: { DISABLED: 0, ENABLED: 1 },
  AuthorizationStatus: { NOT_DETERMINED: -1, DENIED: 0, AUTHORIZED: 1 },
  EventType: { PRESS: 1, ACTION_PRESS: 2, DELIVERED: 3, DISMISSED: 0 },
  TriggerType: { TIMESTAMP: 0 },
}));

jest.mock('react-native-maps', () => ({
  __esModule: true,
  default: 'MapView',
  Marker: 'Marker',
  Polyline: 'Polyline',
  PROVIDER_GOOGLE: 'google',
}));

jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock'),
);

require('react-native').NativeModules.SalahLocationPermission = {
  foregroundPermission: jest.fn(async () => 'granted'),
};

jest.mock('react-native-fs', () => ({
  TemporaryDirectoryPath: '/app/tmp/',
  CachesDirectoryPath: '/app/cache',
  unlink: jest.fn(async () => {}),
}));
