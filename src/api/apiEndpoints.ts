export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    LOGOUT: '/auth/logout',
  },

  USER: {
    PROFILE: '/user/profile',
    UPDATE_PROFILE: '/user/update-profile',
    DELETE_ACCOUNT: '/user/delete-account',
  },

  MOSQUE: {
    NEAR_BY_MOSQUES: '/mosques/nearby',
    UPLOAD_IMAGE: '/images',
  },
} as const;
