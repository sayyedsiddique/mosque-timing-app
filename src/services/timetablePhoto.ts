import { Platform } from 'react-native';
import RNFS from 'react-native-fs';

// Only remove the picker-created preview, never the user's gallery original.
export async function discardTimetablePreview(uri: string) {
  if (!uri.startsWith('file://')) return;
  try {
    const path = decodeURIComponent(uri.slice(7));
    const ios = Platform.OS === 'ios';
    const root = ios ? RNFS.TemporaryDirectoryPath : RNFS.CachesDirectoryPath;
    if (!root || !root.startsWith('/')) return;
    const prefix =
      root.replace(/\/+$/, '') + '/' + (ios ? '' : 'rn_image_picker_lib_temp_');
    if (!path.startsWith(prefix)) return;
    const name = path.slice(prefix.length);
    if (
      !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}\.(?:jpe?g|png|heic|webp)$/i.test(
        name,
      )
    )
      return;
    await RNFS.unlink(path);
  } catch {
    // The OS can purge its temporary directory before the preview closes.
  }
}
