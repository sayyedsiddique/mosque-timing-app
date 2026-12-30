import { Platform } from 'react-native';
import RNFS from 'react-native-fs';
import { discardTimetablePreview } from '../src/services/timetablePhoto';

const file = '11111111-2222-3333-4444-555555555555.jpg';

test.each(['ios', 'android'] as const)(
  'only removes picker copies on %s',
  async os => {
    const previous = Platform.OS;
    Platform.OS = os;
    try {
      const root =
        os === 'ios' ? '/app/tmp/' : '/app/cache/rn_image_picker_lib_temp_';
      jest.mocked(RNFS.unlink).mockClear();
      for (const uri of [
        'content://photos/' + file,
        'file:///DCIM/' + file,
        'file://' + root + 'original.jpg',
        'file://' + root + '..%2F' + file,
      ]) {
        await discardTimetablePreview(uri);
      }
      expect(RNFS.unlink).not.toHaveBeenCalled();
      await discardTimetablePreview('file://' + root + file);
      expect(RNFS.unlink).toHaveBeenCalledWith(root + file);
    } finally {
      Platform.OS = previous;
    }
  },
);
