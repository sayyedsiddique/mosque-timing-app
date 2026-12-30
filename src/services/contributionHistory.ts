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
type DailyTimes = Partial<UpdateMosquePrayerTimingsPayload['prayerTimes']> & {
  jumma?: PrayerTime[];
};
type FlatContribution = Contribution['mosque'] & {
  historyId: string;
  updatedAt: string;
  prayerTimes?: DailyTimes;
  prayerSchedule: Omit<
    Contribution['prayerSchedule'],
    'prayerTimes' | 'jummaTimes'
  > & {
    prayerTimes?: DailyTimes;
  };
};
type HistoryPage = {
  data: (Contribution | FlatContribution)[];
  nextCursor: string | null;
};

function normalizeContribution(
  item: Contribution | FlatContribution,
): Contribution {
  if (
    !item?.historyId ||
    !Number.isFinite(Date.parse(item.updatedAt)) ||
    !item.prayerSchedule
  ) {
    throw new Error('Invalid history response');
  }
  if ('mosque' in item) {
    if (
      !item.mosque ||
      !Array.isArray(item.prayerSchedule.prayerTimes) ||
      !Array.isArray(item.prayerSchedule.jummaTimes)
    ) {
      throw new Error('Invalid history response');
    }
    return item;
  }

  const {
    historyId,
    updatedAt,
    mosqueId,
    placeId,
    name,
    address,
    latitude,
    longitude,
    prayerSchedule,
  } = item;
  const times = prayerSchedule.prayerTimes ?? item.prayerTimes;
  if (
    !times ||
    typeof times !== 'object' ||
    Array.isArray(times) ||
    (times.jumma != null && !Array.isArray(times.jumma))
  ) {
    throw new Error('Invalid history response');
  }
  const prayers = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
  return {
    historyId,
    updatedAt,
    mosque: { mosqueId, placeId, name, address, latitude, longitude },
    prayerSchedule: {
      ...prayerSchedule,
      prayerTimes: prayers.flatMap(namazName => {
        const time = times[namazName];
        return time ? [{ ...time, namazName }] : [];
      }),
      jummaTimes: (times.jumma ?? []).map((time, index) => ({
        ...time,
        sequence: index + 1,
      })),
    },
  };
}

export const contributionHistoryKey = (userId: string | undefined) =>
  ['contributionHistory', userId] as const;

export async function loadContributions(
  userId: string,
  cursor: string | null = null,
  signal?: AbortSignal,
) {
  const { data: page } = await apiInstance.get<HistoryPage>(
    `${API_ENDPOINTS.USER.USERS}/${encodeURIComponent(userId)}/history`,
    { params: { limit: 20, ...(cursor ? { cursor } : {}) }, signal },
  );
  if (!Array.isArray(page?.data)) throw new Error('Invalid history response');
  return { ...page, data: page.data.map(normalizeContribution) };
}
