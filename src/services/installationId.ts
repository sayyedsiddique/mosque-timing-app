import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUuid } from './randomUuid';

const key = '@mosque/installationId';
let pending: Promise<string> | undefined;

async function readOrCreate() {
  const saved = await AsyncStorage.getItem(key);
  if (saved) return saved;

  const id = `installation-${await randomUuid()}`;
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
