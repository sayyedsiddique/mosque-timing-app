import { NativeModules } from 'react-native';
import type { Language } from '../types';

type LocationDetails = { address: string | null; city: string | null };
type Lookup<T> = (
  latitude: number,
  longitude: number,
  language: Language,
) => Promise<T | null>;
type ReverseGeocoder = {
  lookup: Lookup<string>;
  lookupDetails?: Lookup<LocationDetails>;
};

export async function getLocationDetails(
  latitude: number,
  longitude: number,
  language: Language,
): Promise<LocationDetails> {
  const geocoder: ReverseGeocoder | undefined = NativeModules.ReverseGeocoder;
  const details = geocoder?.lookupDetails
    ? await geocoder.lookupDetails(latitude, longitude, language)
    : {
        address: await geocoder?.lookup(latitude, longitude, language),
        city: null,
      };
  return {
    address:
      details?.address
        ?.split(/[\r\n]+/)
        .map(line => line.trim())
        .filter(Boolean)
        .join(', ') || null,
    city: details?.city?.trim() || null,
  };
}

export async function getLocationAddress(
  latitude: number,
  longitude: number,
  language: Language,
) {
  return (await getLocationDetails(latitude, longitude, language)).address;
}
