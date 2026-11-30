/* global jest */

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

jest.mock('@react-native-ml-kit/text-recognition', () => ({
  recognize: jest.fn(),
}));
