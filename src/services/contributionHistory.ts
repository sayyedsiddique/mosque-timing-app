import AsyncStorage from '@react-native-async-storage/async-storage';
import type { UpdateMosquePrayerTimingsPayload } from '../types';

export type Contribution = UpdateMosquePrayerTimingsPayload & {
  id: string;
  address: string;
  localImageUri?: string;
  updatedAt: string;
};

export const contributionHistoryKey = (userId: string | undefined) =>
  ['contributionHistory', userId] as const;

const storageKey = (userId: string) => `@mosque/contributions/${userId}`;
const pendingWrites = new Map<string, Promise<void>>();

export async function loadContributions(
  userId: string,
): Promise<Contribution[]> {
  const saved = await AsyncStorage.getItem(storageKey(userId));
  return saved ? JSON.parse(saved) : [];
}

export function saveContribution(
  userId: string,
  payload: UpdateMosquePrayerTimingsPayload,
  address: string,
  localImageUri?: string,
) {
  const updatedAt = new Date().toISOString();
  const previous = pendingWrites.get(userId) ?? Promise.resolve();
  const write = previous
    .catch(() => {})
    .then(async () => {
      const entries = await loadContributions(userId);
      const entry: Contribution = {
        ...payload,
        id: `${updatedAt}/${entries.length}`,
        address,
        localImageUri,
        updatedAt,
      };
      await AsyncStorage.setItem(
        storageKey(userId),
        JSON.stringify([entry, ...entries]),
      );
    });
  pendingWrites.set(userId, write);
  return write.finally(() => {
    if (pendingWrites.get(userId) === write) pendingWrites.delete(userId);
  });
}
