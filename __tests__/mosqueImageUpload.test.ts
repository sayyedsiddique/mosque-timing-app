import apiInstance from '../src/api/apiInstance';
import { uploadMosqueImage } from '../src/api/mosqueApis/mosqueApis';

test('passes one image file to the network adapter after Axios transforms', async () => {
  const runtime = globalThis as unknown as { FormData: typeof FormData };
  const originalFormData = runtime.FormData;
  runtime.FormData = require('react-native/Libraries/Network/FormData').default;
  const original = apiInstance.defaults.adapter;
  const uri = 'file:///tmp/timetable.jpg';
  apiInstance.defaults.adapter = async config => ({
    config,
    data: {},
    headers: {},
    status: 201,
    statusText: 'Created',
  });
  try {
    const { config } = await uploadMosqueImage(
      { uri, type: 'image/jpeg', fileName: 'timetable.jpg' },
      'place-1',
    );
    expect(config.method).toBe('post');
    expect(apiInstance.getUri({ url: config.url, params: config.params })).toBe(
      'https://example.test/gemini-carbon/upload?placeId=place-1',
    );
    expect(config.headers.getContentType()).toBe('multipart/form-data');
    expect(config.data).toBeInstanceOf(runtime.FormData);
    expect(config.params).toEqual({ placeId: 'place-1' });
    expect(
      (config.data as unknown as { getParts(): unknown[] }).getParts(),
    ).toMatchObject([
      {
        fieldName: 'image',
        uri,
        headers: {
          'content-type': 'image/jpeg',
          'content-disposition':
            'form-data; name="image"; filename="timetable.jpg"',
        },
      },
    ]);
  } finally {
    apiInstance.defaults.adapter = original;
    runtime.FormData = originalFormData;
  }
});
