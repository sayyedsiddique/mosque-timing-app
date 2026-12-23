import { NativeModules } from 'react-native';
import { getLocaleTag } from '../i18n/languages';
import type { Language } from '../types';

type LocationDetails = { address: string | null; city: string | null };
type Lookup<T> = (
  latitude: number,
  longitude: number,
  language: string,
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
  const locale = getLocaleTag(language);
  const geocoder: ReverseGeocoder | undefined = NativeModules.ReverseGeocoder;
  const details = geocoder?.lookupDetails
    ? await geocoder.lookupDetails(latitude, longitude, locale)
    : {
        address: await geocoder?.lookup(latitude, longitude, locale),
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
