import { scheduleRows, type PrayerSchedule } from '../../utils/nextJamaat';
import { Asset } from 'react-native-image-picker';
import {
  Mosque,
  NearbyMosqueParams,
  UpdateMosquePrayerTimingsPayload,
} from '../../types';
import { API_ENDPOINTS } from '../apiEndpoints';
import apiInstance from '../apiInstance';

type NearbyMosque = Omit<Mosque, 'isVerified' | 'prayerTimings'> &
  Partial<Pick<Mosque, 'isVerified' | 'prayerTimings'>> & {
    prayerSchedule?: PrayerSchedule | null;
  };

function normalizeMosque({ prayerSchedule, ...mosque }: NearbyMosque): Mosque {
  const prayerTimings = prayerSchedule
    ? scheduleRows(prayerSchedule)
    : mosque.prayerTimings ?? [];
  return {
    ...mosque,
    timezone: prayerSchedule?.timezone ?? mosque.timezone,
    effectiveFrom: prayerSchedule?.effectiveFrom,
    effectiveUntil: prayerSchedule?.effectiveUntil,
    isVerified: mosque.isVerified ?? false,
    timingAvailable: prayerTimings.length > 0,
    prayerTimings,
  };
}

export async function getActiveMosque(placeId: string, signal?: AbortSignal) {
  const { data } = await apiInstance.get<{ data: NearbyMosque }>(
    API_ENDPOINTS.MOSQUE.DETAILS,
    {
      params: { placeId },
      signal,
    },
  );
  if (data?.data?.placeId !== placeId)
    throw new Error('Invalid mosque response');
  return normalizeMosque(data.data);
}

// Get nearby mosques list by user current location
export const getNearbyMosques = async (
  params: NearbyMosqueParams,
  signal?: AbortSignal,
) => {
  const { data } = await apiInstance.get<{ data: NearbyMosque[] }>(
    API_ENDPOINTS.MOSQUE.NEAR_BY_MOSQUES,
    { params, signal },
  );
  if (!Array.isArray(data?.data)) {
    throw new Error('Invalid nearby-mosque response.');
  }
  return data.data.map(normalizeMosque);
};

export const uploadMosqueImage = async (image: Asset, placeId: string) => {
  if (!image?.uri) {
    throw new Error('Invalid image');
  }

  const formData = new FormData();

  formData.append('image', {
    uri: image.uri,
    type: image.type || 'image/jpeg',
    name: image.fileName || 'mosque-image.jpg',
  } as any);

  return apiInstance.post(API_ENDPOINTS.MOSQUE.UPLOAD_IMAGE, formData, {
    // Preserve native URI file parts when Axios does not recognize RN FormData.
    transformRequest: body => body,
    params: {
      placeId,
    },
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

export const updateMosquePrayerTimingsApi = async (
  payload: UpdateMosquePrayerTimingsPayload,
) => {
  const { data } = await apiInstance.put(
    API_ENDPOINTS.MOSQUE.MOSQUE_PRAYER_TIMINGS,
    payload,
  );

  return data;
};
