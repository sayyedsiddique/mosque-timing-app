import axios from 'axios';
import Config from 'react-native-config';

const apiInstance = axios.create({
  baseURL: Config.NODE_API_BASE_URL,
  timeout: Number(Config.API_TIMEOUT) || 30000,
  // headers: {
  //   'Content-Type': 'application/json',
  //   Accept: 'application/json',
  // },
});

const logPath = (url?: string) =>
  url?.split('?')[0].replace(/^\/users\/[^/]+/, '/users/:id');

// Request Interceptor
apiInstance.interceptors.request.use(
  config => {
    if (!config.baseURL) {
      throw new Error('NODE_API_BASE_URL is missing');
    }

    if (config.headers.Authorization == null) {
      const token = Config.API_BEARER_TOKEN?.trim();
      if (!token) throw new Error('API_BEARER_TOKEN is missing');
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (__DEV__) {
      console.log('API Request:', {
        method: config.method?.toUpperCase(),
        url: logPath(config.url),
        hasToken: Boolean(config.headers.Authorization),
      });
    }

    return config;
  },
  error => {
    return Promise.reject(error);
  },
);

// Response Interceptor
apiInstance.interceptors.response.use(
  response => {
    if (__DEV__) {
      console.log('API Success:', {
        status: response.status,
        url: logPath(response.config.url),
      });
    }

    return response;
  },
  error => {
    if (axios.isAxiosError(error)) {
      if (__DEV__) {
        console.log('API Error:', {
          url: logPath(error.config?.url),
          status: error.response?.status,
          message: error.message,
          code: error.code,
        });
      }

      switch (error.response?.status) {
        case 400:
          console.log('Bad Request');
          break;

        case 401:
          console.log('Unauthorized');
          break;

        case 403:
          console.log('Forbidden');
          break;

        case 404:
          console.log('Not Found');
          break;

        case 500:
          console.log('Internal Server Error');
          break;

        default:
          if (error.code === 'ECONNABORTED') {
            console.log('Request Timeout');
          } else if (!error.response) {
            console.log('Network or Request Error');
          }
      }
    }

    return Promise.reject(error);
  },
);

export default apiInstance;

// Zaps Copied ApiInstance

// import axios from 'axios';
// import { Alert } from 'react-native';
// import NetInfo from '@react-native-community/netinfo';
// import AsyncStorage from '@react-native-async-storage/async-storage';
// import RNRestart from 'react-native-restart-newarch';

// if (!NODE_API_BASE_URL) {
//   throw new Error('API_BASE_URL is missing');
// }

// const apiInstance = axios.create({
//   baseURL: NODE_API_BASE_URL,
//   timeout: Number(API_TIMEOUT) || 30000,
//   headers: {
//     'Content-Type': 'application/json',
//     Accept: 'application/json',
//   },
// });

// apiInstance.interceptors.request.use(
//   async (config: any) => {
//     try {
//       // let token = await getAccessToken();
//       // const xTenantId = decodeToken(token);
//       // const lang = await retrieveDataFromAsyncStorage(
//       //   AsyncStorageKeys.language,
//       // );
//       // console.log('Config: ', config.headers);

//       const tenantId = config['x-tenant-id'];
//       const overrideTenantId = config.overrideTenantId;

//       // config.headers['Accept-Language'] = lang ? lang : 'en';
//       // config.headers['x-tenant-id'] =
//       //   overrideTenantId != null
//       //     ? overrideTenantId
//       //     : parseInt(tenantId) === 0
//       //     ? tenantId
//       //     : xTenantId;
//       config.headers['Content-Type'] = 'application/json';
//       // config.headers['X-API-Key'] = X_API_KEY;
//       // config.headers.Authorization = token;

//       const netState = await NetInfo.fetch();
//       if (!netState.isConnected) {
//         Alert.alert('No Internet', 'Please check your connection.');
//       }

//       return config;
//     } catch (err) {
//       console.error('Request interceptor error:', err);
//       return Promise.reject(err);
//     }
//   },

//   error => Promise.reject(error),
// );

// // -------- Global Response From All Apis --------

// apiInstance.interceptors.response.use(
//   async response => response,
//   async error => {
//     const originalRequest = error.config;
//     const status = error?.response?.status;
//     const requestUrl = originalRequest.url;

//     if (!status) {
//       console.log('No response status, possible network error.');
//       return Promise.reject(error);
//     }

//     if (status === 401) {
//       const isRefreshingCall = requestUrl?.includes('/refresh');

//       if (isRefreshingCall) {
//         console.log('❌ Refresh token failed — logging out');
//         await AsyncStorage.clear();
//         RNRestart.restart();
//         return Promise.reject(error);
//       }

//       // if (!originalRequest._retry) {
//       //   originalRequest._retry = true;

//       //   try {
//       //     const CheckBiometric = await AsyncStorage.getItem(
//       //       AsyncStorageKeys.biometricLogin,
//       //     );

//       //     if (CheckBiometric === 'true') {
//       //       if (!getGlobalAlertTriggered()) {
//       //         setGlobalAlertTriggered(true);
//       //         triggerAlert();
//       //       }
//       //     } else {
//       //       const refreshToken: any = await getRefreshTokenFromKeychain();

//       //       const res = await refreshTokenApi(
//       //         refreshToken?.password ? refreshToken?.password : refreshToken,
//       //       );

//       //       if (res?.data?.responseBody?.accessToken) {
//       //         const contact = await retrieveDataFromAsyncStorage(
//       //           AsyncStorageKeys.email,
//       //         );
//       //         await saveTokenInKeychain(
//       //           'accessToken',
//       //           contact,
//       //           res.data.responseBody.accessToken,
//       //         );

//       //         originalRequest.headers.Authorization =
//       //           res.data.responseBody.accessToken;
//       //         return instance(originalRequest);
//       //       } else {
//       //         console.log('Refresh API returned no token — logging out');
//       //         await AsyncStorage.clear();
//       //         RNRestart.restart();
//       //       }
//       //     }
//       //   } catch (refreshError) {
//       //     console.log('Refresh call failed', refreshError);
//       //     await AsyncStorage.clear();
//       //     RNRestart.restart();
//       //   }
//       // }
//     } else if (status === 400) {
//       console.log('⚠️ 400 Bad Request on:', requestUrl);
//       const isRefreshingCall = requestUrl?.includes('/refresh');

//       if (isRefreshingCall) {
//         console.log('❌ 400 on refresh — logging out');
//         await AsyncStorage.clear();
//         RNRestart.restart();
//         return Promise.reject(error);
//       }
//     } else if (status === 403) {
//       console.log('⛔ 403 Forbidden — logging out');
//       await AsyncStorage.clear();
//       RNRestart.restart();
//     }

//     return Promise.reject(error);
//   },
// );

// export default apiInstance;
