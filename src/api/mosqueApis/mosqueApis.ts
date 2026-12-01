// import apiInstance from './apiInstance';
// import { API_ENDPOINTS } from './apiEndpoints';
import { Asset } from 'react-native-image-picker';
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

export const uploadMosqueImage = async (image: Asset) => {
  if (!image?.uri) {
    throw new Error('Invalid image');
  }

  const formData = new FormData();

  formData.append('image', {
    uri: image.uri,
    type: image.type || 'image/jpeg',
    name: image.fileName || 'mosque-image.jpg',
  } as any);

  const response = await apiInstance.post(
    API_ENDPOINTS.MOSQUE.UPLOAD_IMAGE,
    formData,
    {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    },
  );
  console.log('image response ', response);

  return response.data;
};
