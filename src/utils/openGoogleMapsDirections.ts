import { Linking, NativeModules, Platform } from 'react-native';

export async function openGoogleMapsDirections({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  const destination = encodeURIComponent(`${latitude},${longitude}`);
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;

  if (Platform.OS === 'ios') {
    let installed: boolean;
    try {
      installed = await Linking.canOpenURL('comgooglemaps://');
    } catch {
      // Older builds can open the directions link before the scheme is registered.
      await Linking.openURL(directionsUrl);
      return;
    }

    if (!installed) {
      await Linking.openURL('https://apps.apple.com/app/id585027354');
      return;
    }

    try {
      await Linking.openURL(`comgooglemaps://?daddr=${destination}`);
    } catch {
      await Linking.openURL(directionsUrl);
    }
    return;
  }

  const googleMaps = NativeModules.GoogleMaps;
  if (!googleMaps) {
    await Linking.openURL(directionsUrl);
    return;
  }
  if (await googleMaps.openDirections(latitude, longitude)) {
    return;
  }

  const listing = 'details?id=com.google.android.apps.maps';
  try {
    await Linking.openURL(`market://${listing}`);
  } catch {
    await Linking.openURL(`https://play.google.com/store/apps/${listing}`);
  }
}
