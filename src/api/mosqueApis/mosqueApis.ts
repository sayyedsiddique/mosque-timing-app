// import apiInstance from './apiInstance';
// import { API_ENDPOINTS } from './apiEndpoints';
import { NearbyMosqueParams } from '../../types';
import { API_ENDPOINTS } from '../apiEndpoints';
import apiInstance from '../apiInstance';

// Get nearby mosques list by user current location
export const getNearbyMosques = async (
  params: NearbyMosqueParams,
  signal?: AbortSignal,
) => {
  const response = await apiInstance.get(API_ENDPOINTS.MOSQUE.NEAR_BY_MOSQUES, {
    params,
    signal,
  });

  return response.data;
};
