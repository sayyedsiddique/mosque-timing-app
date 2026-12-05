import { NativeModules } from 'react-native';
import type { Language } from '../types';

type ReverseGeocoder = {
  lookup(
    latitude: number,
    longitude: number,
    language: Language,
  ): Promise<string | null>;
};

export async function getLocationAddress(
  latitude: number,
  longitude: number,
  language: Language,
): Promise<string | null> {
  const geocoder: ReverseGeocoder | undefined = NativeModules.ReverseGeocoder;
  const address = await geocoder?.lookup(latitude, longitude, language);
  return (
    address
      ?.split(/[\r\n]+/)
      .map(line => line.trim())
      .filter(Boolean)
      .join(', ') || null
  );
}
