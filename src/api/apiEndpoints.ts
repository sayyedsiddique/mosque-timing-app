export const API_ENDPOINTS = {
  AUTH: {
    GOOGLE: '/auth/google',
    ME: '/users/me',
    REFRESH: '/auth/refresh',
    LINK_GOOGLE: '/auth/link-google',
    LINK_MOBILE: '/auth/link-mobile',
    CHANGE_PIN: '/auth/change-pin',
    RECOVERY: '/auth/recovery-code',
    RESET: '/auth/reset-pin',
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
