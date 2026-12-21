import React from 'react';
import { Alert, Text } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { LoadingState } from '../src/components/states';
import apiInstance from '../src/api/apiInstance';
import { uploadMosqueImage } from '../src/api/mosqueApis/mosqueApis';
import { queryClient } from '../src/config/queryClient';
import { MosqueDetailsScreen } from '../src/screens/MosqueDetailsScreen';
import { AppProvider } from '../src/store/AppContext';
import { ThemeContext } from '../src/theme';
import type { Mosque } from '../src/types';

jest.mock('../src/services/installationId', () => ({
  getInstallationId: async () => 'installation-ocr-loading-test',
}));

jest.mock('../src/api/apiInstance', () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
  uploadMosqueImage: jest.fn(),
  updateMosquePrayerTimingsApi: jest.fn(),
}));

const mosque: Mosque = {
  mosqueId: 'mosque-1',
  placeId: 'place-1',
  name: 'Masjid-e-Noor',
  address: 'Main Road',
  latitude: 20,
  longitude: 70,
  distanceKm: 0.8,
  isVerified: true,
  timingAvailable: false,
  prayerTimings: [],
};

const mockAsset = {
  uri: 'file:///tmp/timetable.jpg',
  type: 'image/jpeg',
  fileName: 'timetable.jpg',
};

const successUploadResponse = {
  status: 201,
  data: {
    imageUrl: 'https://cdn.example.com/timetable.jpg',
    ocr: {
      status: 'completed',
      detectedTimes: {
        fajr: { azaan: '5:00 AM', jamaat: '5:15 AM' },
        dhuhr: { azaan: '12:30 PM', jamaat: '1:00 PM' },
      },
    },
  },
};

const mockGallery = jest.mocked(launchImageLibrary);
const mockCamera = jest.mocked(launchCamera);
const mockUpload = jest.mocked(uploadMosqueImage);
const mockLookup = jest.mocked(apiInstance.get);

let renderer: ReactTestRenderer;

async function mount() {
  const props: React.ComponentProps<typeof MosqueDetailsScreen> = {
    navigation: {} as React.ComponentProps<
      typeof MosqueDetailsScreen
    >['navigation'],
    route: {
      key: 'details',
      name: 'MosqueDetails',
      params: { mosqueDetails: mosque },
    },
  };
  await act(async () => {
    renderer = create(
      <AppProvider launchComplete={false}>
        <MosqueDetailsScreen {...props} />
      </AppProvider>,
      { createNodeMock: () => ({}) },
    );
  });
}

function getUpdateButton() {
  return renderer.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        node.findAllByProps({ children: 'Update Prayer Timings' }).length > 0,
    )
    .at(-1)!;
}

async function openImageOption(label: 'Choose from Gallery' | 'Take Photo') {
  await act(async () => {
    getUpdateButton().props.onPress();
  });
  const options = jest.mocked(Alert.alert).mock.calls.at(-1)![2]!;
  return options.find(option => option.text === label)!.onPress!;
}

const getAllTexts = () =>
  renderer.root.findAllByType(Text).map(node => node.props.children);

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockLookup.mockResolvedValue({ data: { data: null } });
});

afterEach(async () => {
  await act(async () => renderer?.unmount());
  queryClient.clear();
  jest.restoreAllMocks();
});

test('shows centered analyzing overlay during gallery extraction and displays Review UI on success', async () => {
  type UploadResult = Awaited<ReturnType<typeof uploadMosqueImage>>;
  let resolveUpload!: (value: UploadResult) => void;
  mockGallery.mockResolvedValue({ assets: [mockAsset] });
  mockUpload.mockImplementation(
    () =>
      new Promise<UploadResult>(resolve => {
        resolveUpload = resolve;
      }),
  );

  await mount();
  const chooseGallery = await openImageOption('Choose from Gallery');

  let uploadPromise!: Promise<void>;
  await act(async () => {
    uploadPromise = Promise.resolve(chooseGallery());
  });

  // Loader overlay is visible immediately with exact copy
  expect(
    renderer.root.findAllByProps({ testID: 'ocr-loading-overlay' }).length,
  ).toBeGreaterThan(0);
  const loadingTexts = getAllTexts();
  expect(loadingTexts).toContain('Analyzing Your Image...');
  expect(loadingTexts).toContain(
    'Please wait while we extract the prayer timings.',
  );

  // Duplicate upload call is blocked while processing and image action buttons are disabled
  const removeButton = renderer.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        node.findAllByProps({ children: 'Remove image' }).length > 0,
    )
    .at(-1)!;
  const changeButton = renderer.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        node.findAllByProps({ children: 'Change image' }).length > 0,
    )
    .at(-1)!;
  expect(removeButton.props.disabled).toBe(true);
  expect(changeButton.props.disabled).toBe(true);

  await act(async () => {
    await changeButton.props.onPress();
    await chooseGallery();
  });
  expect(mockUpload).toHaveBeenCalledTimes(1);

  // Finish extraction successfully
  await act(async () => {
    resolveUpload(successUploadResponse as unknown as UploadResult);
    await uploadPromise;
  });

  expect(
    renderer.root.findAllByProps({ testID: 'ocr-loading-overlay' }),
  ).toHaveLength(0);
  expect(getAllTexts()).toContain('Review extracted timings');
});

test('shows centered analyzing overlay during camera extraction and hides on error', async () => {
  let rejectUpload!: (reason?: unknown) => void;
  mockCamera.mockResolvedValue({ assets: [mockAsset] });
  mockUpload.mockImplementation(
    () =>
      new Promise((_, reject) => {
        rejectUpload = reject;
      }) as ReturnType<typeof uploadMosqueImage>,
  );

  await mount();
  const takePhoto = await openImageOption('Take Photo');

  let uploadPromise!: Promise<void>;
  await act(async () => {
    uploadPromise = Promise.resolve(takePhoto());
  });

  expect(
    renderer.root.findAllByProps({ testID: 'ocr-loading-overlay' }).length,
  ).toBeGreaterThan(0);
  const loadingTexts = getAllTexts();
  expect(loadingTexts).toContain('Analyzing Your Image...');
  expect(loadingTexts).toContain(
    'Please wait while we extract the prayer timings.',
  );

  // Fail the API request
  await act(async () => {
    rejectUpload(new Error('Network error'));
    await uploadPromise;
  });

  // Loader is reset and existing error message is shown
  expect(
    renderer.root.findAllByProps({ testID: 'ocr-loading-overlay' }),
  ).toHaveLength(0);
  expect(getAllTexts()).toContain(
    'Image upload failed. Please select the photo again to retry.',
  );
});

test('does not show overlay when picker is cancelled and allows subsequent retry', async () => {
  mockGallery
    .mockResolvedValueOnce({ didCancel: true })
    .mockResolvedValueOnce({ assets: [mockAsset] });
  mockUpload.mockResolvedValueOnce(
    successUploadResponse as unknown as Awaited<
      ReturnType<typeof uploadMosqueImage>
    >,
  );

  await mount();
  const chooseGallery = await openImageOption('Choose from Gallery');

  await act(async () => {
    await chooseGallery();
  });
  expect(
    renderer.root.findAllByProps({ testID: 'ocr-loading-overlay' }),
  ).toHaveLength(0);
  expect(mockUpload).not.toHaveBeenCalled();

  const retryGallery = await openImageOption('Choose from Gallery');
  await act(async () => {
    await retryGallery();
  });
  expect(mockUpload).toHaveBeenCalledTimes(1);
  expect(getAllTexts()).toContain('Review extracted timings');
});

test('shows centered modal with updated message when no prayer timings are detected', async () => {
  mockGallery.mockResolvedValueOnce({ assets: [mockAsset] });
  mockUpload.mockResolvedValueOnce({
    status: 201,
    data: {
      imageUrl: 'https://cdn.example.com/blurry.jpg',
      ocr: { status: 'completed', detectedTimes: {} },
    },
  } as unknown as Awaited<ReturnType<typeof uploadMosqueImage>>);

  await mount();
  const chooseGallery = await openImageOption('Choose from Gallery');
  await act(async () => {
    await chooseGallery();
  });

  expect(
    renderer.root.findAllByProps({ testID: 'ocr-loading-overlay' }),
  ).toHaveLength(0);
  expect(
    renderer.root.findAllByProps({ testID: 'ocr-no-timings-modal' }).length,
  ).toBeGreaterThan(0);

  const texts = getAllTexts();
  expect(texts).toContain('No Timings Detected');
  expect(texts).toContain(
    'No prayer timings were detected. Please crop the photo to focus on the prayer timetable and try again.',
  );
  expect(texts).not.toContain(
    'Photo uploaded, but no prayer times were detected. Try a clearer photo.',
  );

  // Pressing OK closes the modal
  const okButton = renderer.root
    .findAllByProps({ accessibilityRole: 'button', accessibilityLabel: 'OK' })
    .find(node => typeof node.props.onPress === 'function')!;
  await act(async () => {
    okButton.props.onPress();
  });
  expect(
    renderer.root.findAllByProps({ testID: 'ocr-no-timings-modal' }),
  ).toHaveLength(0);
});

test('overlay loading state supports both light and dark themes with touch blocking', async () => {
  const expectedBackdrop = {
    light: 'rgba(23,43,37,0.35)',
    dark: 'rgba(0,0,0,0.62)',
  };
  for (const mode of ['light', 'dark'] as const) {
    let localRenderer!: ReactTestRenderer;
    await act(async () => {
      localRenderer = create(
        <AppProvider launchComplete={false}>
          <ThemeContext.Provider value={mode}>
            <LoadingState
              variant="overlay"
              title="Analyzing Your Image..."
              description="Please wait while we extract the prayer timings."
              testID={`ocr-loading-${mode}`}
            />
          </ThemeContext.Provider>
        </AppProvider>,
      );
    });
    const backdrop = localRenderer.root.findByProps({
      accessibilityViewIsModal: true,
    });
    expect(backdrop.props.onStartShouldSetResponder()).toBe(true);
    expect(backdrop.props.style.backgroundColor).toBe(expectedBackdrop[mode]);
    const texts = localRenderer.root
      .findAllByType(Text)
      .map(node => node.props.children);
    expect(texts).toContain('Analyzing Your Image...');
    expect(texts).toContain(
      'Please wait while we extract the prayer timings.',
    );
    await act(async () => localRenderer.unmount());
  }
});
