import { accountsEnabled } from '../auth/mode';
import { accountHistory } from '../auth/client';
import apiInstance from '../api/apiInstance';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import type { PrayerTime, UpdateMosquePrayerTimingsPayload } from '../types';

export type Contribution = {
  historyId: string;
  updatedAt: string;
  mosque: {
    mosqueId: string | null;
    placeId: string;
    name: string;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  prayerSchedule: Omit<
    UpdateMosquePrayerTimingsPayload,
    'mosqueId' | 'placeId' | 'prayerTimes'
  > & {
    prayerTimes: (PrayerTime & { namazName: string })[];
  };
};
type HistoryPage = { data: Contribution[]; nextCursor: string | null };

export const contributionHistoryKey = (userId: string | undefined) =>
  ['contributionHistory', userId] as const;

export async function loadContributions(
  userId: string,
  cursor: string | null = null,
  signal?: AbortSignal,
) {
  const { data: page } = accountsEnabled
    ? { data: await accountHistory(cursor, signal) }
    : await apiInstance.get<HistoryPage>(
        `${API_ENDPOINTS.USER.USERS}/${encodeURIComponent(userId)}/history`,
        { params: { limit: 20, ...(cursor ? { cursor } : {}) }, signal },
      );
  if (
    !Array.isArray(page?.data) ||
    page.data.some(
      item =>
        !item?.historyId ||
        !item.mosque ||
        !Number.isFinite(Date.parse(item.updatedAt)) ||
        !Array.isArray(item.prayerSchedule?.prayerTimes) ||
        !Array.isArray(item.prayerSchedule?.jummaTimes),
    )
  ) {
    throw new Error('Invalid history response');
  }
  return page;
}
