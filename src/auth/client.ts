import Config from 'react-native-config';
import { Platform } from 'react-native';
import * as Keychain from 'react-native-keychain';
import axios from 'axios';
import { API_ENDPOINTS } from '../api/apiEndpoints';
import type { RegistrationSession } from '../api/userApis/registration';
import type { Contribution } from '../services/contributionHistory';
import type { UpdateMosquePrayerTimingsPayload } from '../types';
import { useMockAuth, useDemoGoogle } from './mode';

const routes = {
  ...API_ENDPOINTS.AUTH,
  HISTORY: '/users/me/history',
  SUBMIT: API_ENDPOINTS.MOSQUE.MOSQUE_PRAYER_TIMINGS,
};
type Action = keyof typeof routes;
type Tokens = { accessToken: string; refreshToken: string; expiresIn: number };
type Profile = {
  user: {
    userId: string;
    username: string;
    phoneNumber: string | null;
    email: string | null;
    hasGoogle: boolean;
    hasPin: boolean;
    profileImage: string | null;
  };
};
export type Operation =
  | 'GOOGLE'
  | 'LOGIN'
  | 'REGISTER'
  | 'RESET'
  | 'LINK_MOBILE'
  | 'LINK_GOOGLE'
  | 'CHANGE_PIN'
  | 'RECOVERY';
const storage = {
  service: useMockAuth ? 'chatmosque.mock.session' : 'chatmosque.session',
};
let access = '',
  expiry = 0,
  epoch = 0;
let renewing: Promise<void> | undefined;
let onExpired: (() => void) | undefined;
export function watchExpiry(fn: () => void) {
  onExpired = fn;
  return () => {
    if (onExpired === fn) onExpired = undefined;
  };
}
export function statusOf(e: unknown) {
  return axios.isAxiosError(e)
    ? e.response?.status
    : (e as { status?: number })?.status;
}

export async function googleToken() {
  if (useDemoGoogle)
    return (
      require('./mockApis') as typeof import('./mockApis')
    ).mockGoogleToken();
  const webClientId = Config.GOOGLE_WEB_CLIENT_ID?.trim() || undefined;
  const iosClientId = Config.GOOGLE_IOS_CLIENT_ID?.trim() || undefined;
  if ((!useMockAuth && !webClientId) || (Platform.OS === 'ios' && !iosClientId))
    throw new Error('google-configuration');
  const { GoogleSignin } =
    require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({
    ...(webClientId ? { webClientId } : {}),
    ...(iosClientId ? { iosClientId } : {}),
  });
  if (Platform.OS === 'android') await GoogleSignin.hasPlayServices();
  if (GoogleSignin.hasPreviousSignIn()) await GoogleSignin.signOut();
  const result = await GoogleSignin.signIn();
  if (result.type !== 'success') return null;
  if (!result.data.user?.id) throw new Error('google-configuration');
  // The debug backend only needs the selected profile. Never persist Google's token.
  if (useMockAuth)
    return (
      require('./mockApis') as typeof import('./mockApis')
    ).mockGoogleToken(result.data.user);
  if (!result.data.idToken) throw new Error('google-configuration');
  return result.data.idToken;
}
async function request<T>(
  action: Action,
  body: unknown = {},
  token?: string,
  signal?: AbortSignal,
): Promise<T> {
  if (useMockAuth)
    return (require('./mockApis') as typeof import('./mockApis')).mockRequest(
      action,
      body,
      token,
    ) as Promise<T>;
  const baseURL = Config.NODE_API_BASE_URL;
  if (!baseURL?.startsWith('https://')) throw new Error('configuration');
  const get = action === 'ME' || action === 'HISTORY';
  const { data } = await axios.request<T>({
    baseURL,
    url: routes[action],
    method: get ? 'GET' : action === 'SUBMIT' ? 'PUT' : 'POST',
    params: get ? body : undefined,
    data: get ? undefined : body,
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    timeout: 30000,
    signal,
  });
  return data;
}
async function saved() {
  const record = await Keychain.getGenericPassword(storage);
  return record ? record.password : null;
}
async function store(t: Tokens, version: number) {
  if (
    version !== epoch ||
    !t.accessToken ||
    !t.refreshToken ||
    !(t.expiresIn > 0)
  )
    throw new Error('session');
  if (!(await Keychain.setGenericPassword('refresh', t.refreshToken, storage)))
    throw new Error('storage');
  if (version !== epoch) throw new Error('session');
  access = t.accessToken;
  expiry = Date.now() + t.expiresIn * 1000 - 15000;
}
async function clear() {
  epoch++;
  access = '';
  expiry = 0;
  onExpired?.();
  await Keychain.resetGenericPassword(storage);
}
function renew() {
  if (!renewing) {
    const version = epoch;
    renewing = (async () => {
      const refreshToken = await saved();
      if (!refreshToken)
        throw Object.assign(new Error('expired'), { status: 401 });
      await store(await request<Tokens>('REFRESH', { refreshToken }), version);
    })()
      .catch(async e => {
        if (version === epoch && [401, 403].includes(statusOf(e) ?? 0))
          await clear();
        throw e;
      })
      .finally(() => {
        renewing = undefined;
      });
  }
  return renewing;
}
async function authorized<T>(
  action: Action,
  body: unknown = {},
  signal?: AbortSignal,
) {
  const version = epoch;
  if (!access || Date.now() >= expiry) await renew();
  if (version !== epoch) throw new Error('session');
  const token = access;
  try {
    return await request<T>(action, body, token, signal);
  } catch (e) {
    if (
      version !== epoch ||
      statusOf(e) !== 401 ||
      !['ME', 'HISTORY', 'SUBMIT'].includes(action)
    )
      throw e;
    if (token === access) await renew();
    if (version !== epoch) throw new Error('session');
    return request<T>(action, body, access, signal);
  }
}
function session({ user }: Profile): RegistrationSession {
  if (!user?.userId || !user.username) throw new Error('profile');
  return {
    user: {
      id: String(user.userId),
      username: user.username,
      mobileNumber: user.phoneNumber,
      email: user.email,
      hasPin: user.hasPin,
      hasGoogle: user.hasGoogle,
      profileImage: user.profileImage,
    },
  };
}
export async function restore() {
  if (!(await saved())) return null;
  try {
    return session(await authorized<Profile>('ME'));
  } catch (e) {
    if (statusOf(e) === 401) {
      await clear();
      return null;
    }
    throw e;
  }
}
export async function signOut() {
  await renewing?.catch(() => {});
  const refreshToken = await saved();
  await clear();
  if (refreshToken) await request('LOGOUT', { refreshToken });
}
export async function execute(action: Operation, body: Record<string, string>) {
  if (action === 'RESET') {
    await request(action, body);
    return null;
  }
  if (action === 'CHANGE_PIN') {
    await authorized(action, body);
    await clear();
    return null;
  }
  if (action === 'RECOVERY')
    return (await authorized<{ recoveryCode: string }>(action, body))
      .recoveryCode;
  if (action === 'LINK_GOOGLE' || action === 'LINK_MOBILE')
    return session(await authorized<Profile>(action, body));
  const version = epoch;
  const result = await request<Profile & Tokens>(action, body);
  const current = session(result);
  await store(result, version);
  return current;
}
export const accountHistory = (cursor: string | null, signal?: AbortSignal) =>
  authorized<{ data: Contribution[]; nextCursor: string | null }>(
    'HISTORY',
    { cursor, limit: 20 },
    signal,
  );
export const accountSubmit = (body: UpdateMosquePrayerTimingsPayload) =>
  authorized<{
    status?: string;
    requiresReview?: boolean;
    data?: { status?: string; requiresReview?: boolean };
  }>('SUBMIT', body);
