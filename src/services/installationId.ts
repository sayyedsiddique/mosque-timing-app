import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDatabase } from '../database/database';

const key = '@mosque/installationId';
let pending: Promise<string> | undefined;

async function readOrCreate() {
  const saved = await AsyncStorage.getItem(key);
  if (saved) return saved;

  // Use the app's native SQLite random source on both Android and iOS.
  const db = await getDatabase();
  const result = await db.executeAsync(
    'SELECT lower(hex(randomblob(16))) AS randomId',
  );
  const hex = result.rows?.item(0)?.randomId;
  if (typeof hex !== 'string' || !/^[a-f0-9]{32}$/.test(hex)) {
    throw new Error('Could not generate installation ID');
  }
  const variant = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  const id = `installation-${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(
    13,
    16,
  )}-${variant}${hex.slice(17, 20)}-${hex.slice(20)}`;
  await AsyncStorage.setItem(key, id);
  return id;
}

export function getInstallationId() {
  pending ??= readOrCreate().finally(() => {
    pending = undefined;
  });
  return pending;
}

export async function resetInstallationId() {
  if (pending) {
    await pending.catch(() => {});
  }
  await AsyncStorage.removeItem(key);
}
