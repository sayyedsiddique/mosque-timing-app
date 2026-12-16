export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    LOGOUT: '/auth/logout',
  },

  USER: {
    USERS: '/users',
    PROFILE: '/user/profile',
    UPDATE_PROFILE: '/user/update-profile',
    DELETE_ACCOUNT: '/user/delete-account',
  },

  MOSQUE: {
    NEAR_BY_MOSQUES: '/mosques/nearby',
    DRIVING_ROUTE: '/mosques/route',
    UPLOAD_IMAGE: '/gemini-carbon/upload',
    MOSQUE_PRAYER_TIMINGS: '/mosques/prayer-times',
  },
} as const;
