import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import Share from 'react-native-share';
import { captureRef } from 'react-native-view-shot';
import { Image } from 'react-native';
import { MosqueDetailsScreen } from '../src/screens/MosqueDetailsScreen';
import type { Mosque } from '../src/types';

jest.mock('../src/store/AppContext', () => ({
  useApp: () => ({ favorites: [], settings: { language: 'en' } }),
}));

const mosque: Mosque = {
  placeId: 'masjid-1',
  name: 'Masjid-e-Tawheed',
  address: 'Example address',
  latitude: 20,
  longitude: 70,
  distanceKm: 1,
  isVerified: true,
  timingAvailable: true,
  prayerTimings: [{ prayer: 'Fajr', azaan: '05:00', jamaat: '05:15' }],
};

async function renderDetails(mosqueDetails: Mosque) {
  type Props = React.ComponentProps<typeof MosqueDetailsScreen>;
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      <MosqueDetailsScreen
        navigation={{} as Props['navigation']}
        route={{
          key: 'details',
          name: 'MosqueDetails',
          params: { mosqueDetails },
        }}
      />,
      { createNodeMock: () => ({}) },
    );
  });
  return renderer;
}

test('shares the published prayer card as a PNG', async () => {
  const url = 'file:///tmp/prayer-timings.png';
  jest.mocked(captureRef).mockResolvedValue(url);
  jest.mocked(Share.open).mockResolvedValue({ success: true, message: '' });
  const renderer = await renderDetails(mosque);
  const button = renderer.root
    .findAllByProps({ accessibilityLabel: 'Share on WhatsApp' })
    .find(node => typeof node.props.onPress === 'function')!;

  const capture = renderer.root.findByProps({ testID: 'prayer-timings-image' });
  expect(
    capture.findAllByProps({ children: mosque.name }).length,
  ).toBeGreaterThan(0);
  expect(
    capture.findAllByProps({ children: '5:15 AM' }).length,
  ).toBeGreaterThan(0);
  expect(renderer.root.findAllByProps({ children: 'Today' })).toHaveLength(0);
  expect(
    renderer.root.findAllByProps({ children: '5:15 AM' }),
  ).not.toHaveLength(0);

  await act(async () => button.props.onPress());

  expect(captureRef).toHaveBeenCalledWith(
    expect.any(Object),
    expect.objectContaining({ format: 'png' }),
  );
  expect(Share.open).toHaveBeenCalledWith(
    expect.objectContaining({ url, type: 'image/png', failOnCancel: false }),
  );
  await act(async () => renderer.unmount());
});

test('hides sharing when the mosque has no timings', async () => {
  const renderer = await renderDetails({ ...mosque, prayerTimings: [] });
  expect(
    renderer.root.findAllByProps({ accessibilityLabel: 'Share on WhatsApp' }),
  ).toHaveLength(0);
  await act(async () => renderer.unmount());
});

test('shows Azaan and Jamaat in 12-hour time on the daily card', async () => {
  const renderer = await renderDetails({
    ...mosque,
    prayerTimings: [
      { prayer: 'Dhuhr', azaan: '12:00', jamaat: '13:05' },
      { prayer: 'Isha', azaan: '19:20', jamaat: '8:00 PM' },
    ],
  });
  for (const time of ['12:00 PM', '1:05 PM', '7:20 PM', '8:00 PM']) {
    expect(renderer.root.findAllByProps({ children: time })).not.toHaveLength(
      0,
    );
  }
  await act(async () => renderer.unmount());
});

test('uses the supplied fallback when the mosque photo fails', async () => {
  const photoUrl = 'https://example.com/mosque.jpg';
  const renderer = await renderDetails({ ...mosque, photoUrl });
  const photo = renderer.root.findByType(Image);
  expect(photo.props.source).toEqual({ uri: photoUrl });
  await act(async () => photo.props.onError());
  expect(photo.props.style).toMatchObject({ width: '100%', height: '100%' });
  expect(photo.parent?.props.style).toMatchObject({
    width: '100%',
    height: 182,
  });
  expect(photo.parent?.props.style.aspectRatio).toBeUndefined();
  expect(photo.props.source).toEqual(
    require('../src/assets/mosque-default.png'),
  );
  await act(async () => renderer.unmount());
});
