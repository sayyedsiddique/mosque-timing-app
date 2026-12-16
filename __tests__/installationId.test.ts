import AsyncStorage from '@react-native-async-storage/async-storage';
import { getInstallationId } from '../src/services/installationId';

const mockExecute = jest.fn(async () => ({
  rows: { item: () => ({ randomId: '0123456789abcdef0123456789abcdef' }) },
}));

jest.mock('../src/database/database', () => ({
  getDatabase: async () => ({ executeAsync: mockExecute }),
}));

test('generates one installation ID and reuses it on subsequent reads', async () => {
  await AsyncStorage.clear();
  const [first, concurrent] = await Promise.all([
    getInstallationId(),
    getInstallationId(),
  ]);
  expect(first).toBe('installation-01234567-89ab-4def-8123-456789abcdef');
  expect(concurrent).toBe(first);
  expect(await getInstallationId()).toBe(first);
  expect(mockExecute).toHaveBeenCalledTimes(1);
});
