import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Config from 'react-native-config';
import { getLocaleTag } from '../i18n/languages';
import type { Language } from '../types';
import { distanceBetweenKm } from '../utils/distanceCalculator';
import type { Coordinates } from './locationService';

export type SelectedLocation = {
  latitude: number;
  longitude: number;
  name: string;
  address: string;
  placeId?: string;
};

export type PlacePrediction = {
  id: string;
  title: string;
  subtitle: string;
  provider: 'google' | 'photon' | 'recent';
  latitude?: number;
  longitude?: number;
  placeId?: string;
  distanceKm?: number;
};

const RECENT_KEY = '@mosque/recent-locations';
const MAX_RECENT = 6;
const PHOTON_URL = 'https://photon.komoot.io/api/';
const GOOGLE_AUTOCOMPLETE_URL =
  'https://maps.googleapis.com/maps/api/place/autocomplete/json';
const GOOGLE_DETAILS_URL =
  'https://maps.googleapis.com/maps/api/place/details/json';

function getGoogleApiKey(): string {
  const key =
    Platform.OS === 'ios'
      ? Config.GOOGLE_MAPS_IOS_API_KEY
      : Config.GOOGLE_MAPS_ANDROID_API_KEY;
  return typeof key === 'string' ? key.trim() : '';
}

export function createSessionToken(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatDistanceBadge(distanceKm?: number): string | null {
  if (typeof distanceKm !== 'number' || !Number.isFinite(distanceKm)) {
    return null;
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(distanceKm < 10 ? 1 : 0)} km`;
}

function formatPhotonAddress(properties: Record<string, unknown>): {
  title: string;
  subtitle: string;
} {
  const str = (key: string) =>
    typeof properties[key] === 'string' ? (properties[key] as string).trim() : '';
  const name = str('name');
  const street = [str('housenumber'), str('street')].filter(Boolean).join(' ');
  const locality = str('district') || str('suburb') || str('locality');
  const city = str('city');
  const state = str('state');
  const country = str('country');

  const title = name || street || locality || city || 'Selected location';
  const parts = [street, locality, city, state, country].filter(
    (part, index, list) =>
      Boolean(part) && part !== title && list.indexOf(part) === index,
  );
  return {
    title,
    subtitle: parts.join(', ') || title,
  };
}

async function searchWithGoogle(
  query: string,
  origin: Coordinates | null,
  language: Language,
  sessionToken: string,
  apiKey: string,
  signal?: AbortSignal,
): Promise<PlacePrediction[] | null> {
  const params = new URLSearchParams({
    input: query,
    key: apiKey,
    language: getLocaleTag(language),
    sessiontoken: sessionToken,
  });
  if (origin) {
    params.set('location', `${origin.latitude},${origin.longitude}`);
    params.set('origin', `${origin.latitude},${origin.longitude}`);
    params.set('radius', '50000');
  }
  const response = await fetch(
    `${GOOGLE_AUTOCOMPLETE_URL}?${params.toString()}`,
    { signal },
  );
  if (!response.ok) return null;
  const json = await response.json();
  if (json?.status === 'ZERO_RESULTS') return [];
  if (json?.status !== 'OK' || !Array.isArray(json?.predictions)) {
    return null;
  }
  return json.predictions.map((item: any) => ({
    id: `google:${item.place_id}`,
    placeId: item.place_id,
    title:
      item.structured_formatting?.main_text?.trim() ||
      item.description?.trim() ||
      'Selected location',
    subtitle:
      item.structured_formatting?.secondary_text?.trim() ||
      item.description?.trim() ||
      '',
    provider: 'google' as const,
    distanceKm:
      typeof item.distance_meters === 'number'
        ? item.distance_meters / 1000
        : undefined,
  }));
}

async function searchWithPhoton(
  query: string,
  origin: Coordinates | null,
  signal?: AbortSignal,
): Promise<PlacePrediction[]> {
  const params = new URLSearchParams({
    q: query,
    limit: '8',
    lang: 'en',
  });
  if (origin) {
    params.set('lat', String(origin.latitude));
    params.set('lon', String(origin.longitude));
  }
  const response = await fetch(`${PHOTON_URL}?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Location search failed (${response.status})`);
  }
  const json = await response.json();
  const features = Array.isArray(json?.features) ? json.features : [];
  return features
    .map((feature: any, index: number) => {
      const coords = feature?.geometry?.coordinates;
      const longitude = Number(coords?.[0]);
      const latitude = Number(coords?.[1]);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
      }
      const { title, subtitle } = formatPhotonAddress(
        feature?.properties ?? {},
      );
      const distanceKm = origin
        ? distanceBetweenKm(origin, { latitude, longitude })
        : undefined;
      return {
        id: `photon:${feature?.properties?.osm_id ?? index}:${latitude.toFixed(5)}:${longitude.toFixed(5)}`,
        title,
        subtitle,
        provider: 'photon' as const,
        latitude,
        longitude,
        distanceKm,
      } satisfies PlacePrediction;
    })
    .filter(Boolean) as PlacePrediction[];
}

export async function searchPlaces(
  query: string,
  options: {
    origin?: Coordinates | null;
    language?: Language;
    sessionToken?: string;
    signal?: AbortSignal;
  } = {},
): Promise<PlacePrediction[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const {
    origin = null,
    language = 'en',
    sessionToken = createSessionToken(),
    signal,
  } = options;

  const googleKey = getGoogleApiKey();
  if (googleKey) {
    try {
      const googleResults = await searchWithGoogle(
        trimmed,
        origin,
        language,
        sessionToken,
        googleKey,
        signal,
      );
      if (googleResults !== null) {
        return googleResults;
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      // Fall back to OpenStreetMap Photon if Google Places is unavailable/denied.
    }
  }

  return searchWithPhoton(trimmed, origin, signal);
}

export async function resolvePlaceDetails(
  prediction: PlacePrediction,
  options: { sessionToken?: string; signal?: AbortSignal } = {},
): Promise<SelectedLocation | null> {
  if (
    typeof prediction.latitude === 'number' &&
    typeof prediction.longitude === 'number' &&
    Number.isFinite(prediction.latitude) &&
    Number.isFinite(prediction.longitude)
  ) {
    return {
      latitude: prediction.latitude,
      longitude: prediction.longitude,
      name: prediction.title,
      address: prediction.subtitle || prediction.title,
      placeId: prediction.placeId,
    };
  }

  if (prediction.provider !== 'google' || !prediction.placeId) {
    return null;
  }
  const googleKey = getGoogleApiKey();
  if (!googleKey) return null;

  const params = new URLSearchParams({
    place_id: prediction.placeId,
    fields: 'name,formatted_address,geometry/location',
    key: googleKey,
  });
  if (options.sessionToken) {
    params.set('sessiontoken', options.sessionToken);
  }

  const response = await fetch(`${GOOGLE_DETAILS_URL}?${params.toString()}`, {
    signal: options.signal,
  });
  if (!response.ok) return null;
  const json = await response.json();
  const loc = json?.result?.geometry?.location;
  const latitude = Number(loc?.lat);
  const longitude = Number(loc?.lng);
  if (
    json?.status !== 'OK' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }
  return {
    latitude,
    longitude,
    name: json.result?.name?.trim() || prediction.title,
    address:
      json.result?.formatted_address?.trim() ||
      prediction.subtitle ||
      prediction.title,
    placeId: prediction.placeId,
  };
}

export async function loadRecentLocations(): Promise<SelectedLocation[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SelectedLocation =>
        item &&
        typeof item.latitude === 'number' &&
        typeof item.longitude === 'number' &&
        typeof item.name === 'string' &&
        typeof item.address === 'string',
    );
  } catch {
    return [];
  }
}

export async function saveRecentLocation(
  location: SelectedLocation,
): Promise<SelectedLocation[]> {
  const existing = await loadRecentLocations();
  const isSame = (item: SelectedLocation) =>
    (location.placeId && item.placeId === location.placeId) ||
    (Math.abs(item.latitude - location.latitude) < 0.0004 &&
      Math.abs(item.longitude - location.longitude) < 0.0004);
  const next = [location, ...existing.filter(item => !isSame(item))].slice(
    0,
    MAX_RECENT,
  );
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
  return next;
}

export async function removeRecentLocation(
  target: SelectedLocation,
): Promise<SelectedLocation[]> {
  const existing = await loadRecentLocations();
  const next = existing.filter(
    item =>
      !(
        (target.placeId && item.placeId === target.placeId) ||
        (Math.abs(item.latitude - target.latitude) < 0.0004 &&
          Math.abs(item.longitude - target.longitude) < 0.0004)
      ),
  );
  await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
  return next;
}
