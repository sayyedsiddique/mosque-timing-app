import { queryClient } from '../src/config/queryClient';
import React from 'react';
import { Alert, TextInput, NativeModules, Platform, Modal } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import apiInstance from '../src/api/apiInstance';
import { launchImageLibrary } from 'react-native-image-picker';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import {
  uploadMosqueImage,
  updateMosquePrayerTimingsApi,
} from '../src/api/mosqueApis/mosqueApis';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { Button } from '../src/components/ui';
import { UserRegistrationModal } from '../src/components/UserRegistrationModal';
import { SuccessModal } from '../src/components/states';
import { MosqueDetailsScreen } from '../src/screens/MosqueDetailsScreen';
import { AppProvider } from '../src/store/AppContext';
import { PRAYERS } from '../src/utils/prayerConfig';

jest.mock('../src/services/randomUuid', () => ({
  randomUuid: async () => '846ca839-85df-4c65-b472-545e37d3aabe',
}));

jest.mock('../src/services/installationId', () => ({
  getInstallationId: async () => 'installation-test',
}));

jest.mock('../src/api/apiInstance', () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
  uploadMosqueImage: jest.fn(async () => ({ status: 201 })),
  updateMosquePrayerTimingsApi: jest.fn(),
}));

const mosque = {
  mosqueId: 'mosque-1',
  placeId: 'place-1',
  name: 'Test Masjid',
  address: 'Test address',
  latitude: 20,
  longitude: 70,
  distanceKm: 1,
  isVerified: false,
  timingAvailable: false,
  prayerTimings: [],
};

const profile = {
  userId: 'contributor-1',
  deviceId: 'installation-test',
  username: 'Example',
  phoneNumber: '+919876543210',
};
const createUser = jest.mocked(apiInstance.post);
const lookup = jest.mocked(apiInstance.get);
const save = jest.mocked(updateMosquePrayerTimingsApi);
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
        <ProfileScreen />
        <MosqueDetailsScreen {...props} />
      </AppProvider>,
    );
  });
}

const button = (title: string) =>
  (modal().length
    ? modal()[0]
        .findAll(n => typeof n.props.onPress === 'function')
        .find(node => node.props.accessibilityLabel === title)
    : undefined) ??
  renderer.root.findAllByType(Button).find(node => node.props.title === title)!;
const modal = () => renderer.root.findAllByType(UserRegistrationModal);
const input = (label: string) =>
  renderer.root
    .findAllByType(TextInput)
    .find(node => node.props.accessibilityLabel === label)!;
const press = async (title: string) => {
  await act(async () => button(title).props.onPress());
};

async function selectPhoto() {
  const update = renderer.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        node.findAllByProps({ children: 'Update Prayer Timings' }).length > 0,
    )
    .at(-1)!;
  await act(async () => update.props.onPress());
  const gallery = jest
    .mocked(Alert.alert)
    .mock.calls.at(-1)![2]!
    .find(option => option.text === 'Choose from Gallery')!;
  await act(async () => gallery.onPress!());
}

async function uploadAndEdit() {
  await selectPhoto();
  const fields = renderer.root.findAllByType(TextInput);
  expect(fields).toHaveLength(12);
  await act(async () => {
    fields.forEach((field, index) => {
      if (!field.props.value)
        field.props.onChangeText(index % 2 ? '05:15' : '05:00');
    });
    fields[0].props.onChangeText('5:40 AM');
  });
}

async function fillProfile() {
  await act(async () => {
    input('Username').props.onChangeText('  Example  ');
    input('Mobile Number').props.onChangeText('9876543210');
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  lookup.mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
  createUser.mockResolvedValue({ data: { data: profile } });
  jest
    .mocked(launchImageLibrary)
    .mockResolvedValue({ assets: [{ uri: 'file:///timings.jpg' }] });
  jest.mocked(uploadMosqueImage).mockResolvedValue({
    status: 201,
    data: {
      ocr: {
        text: PRAYERS.map(({ label }) => `${label} 05:00 05:15`).join('\n'),
      },
    },
  } as Awaited<ReturnType<typeof uploadMosqueImage>>);
  save.mockResolvedValue({});
});

afterEach(async () => {
  await act(async () => renderer?.unmount());
  queryClient.clear();
  jest.restoreAllMocks();
});

test('shows the six jamaat times from a partial Gemini upload', async () => {
  await mount();
  jest.mocked(uploadMosqueImage).mockResolvedValueOnce({
    status: 201,
    data: {
      url: 'https://example.test/timetable.jpg',
      ocr: {
        status: 'partial',
        detectedTimes: {
          fajr: { azaan: null, jamaat: '05:25' },
          dhuhr: { azaan: null, jamaat: '12:35' },
          asr: { azaan: null, jamaat: '16:45' },
          maghrib: { azaan: null, jamaat: '18:19' },
          isha: { azaan: null, jamaat: '19:35' },
          jumma: [{ azaan: null, jamaat: '13:10' }],
        },
      },
    },
  } as Awaited<ReturnType<typeof uploadMosqueImage>>);
  await selectPhoto();
  const fields = renderer.root.findAllByType(TextInput);
  expect(
    fields.filter((_, i) => i % 2).map(field => field.props.value),
  ).toEqual([
    '5:25 AM',
    '12:35 PM',
    '4:45 PM',
    '6:19 PM',
    '7:35 PM',
    '1:10 PM',
  ]);
});

test('does not run local OCR when the upload returns no text', async () => {
  await mount();
  jest.mocked(uploadMosqueImage).mockResolvedValueOnce({
    status: 201,
    data: {},
  } as Awaited<ReturnType<typeof uploadMosqueImage>>);
  await selectPhoto();
  expect(uploadMosqueImage).toHaveBeenCalledTimes(1);
  expect(TextRecognition.recognize).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
});

test('keeps OCR edits on cancellation and requires a successful profile before saving', async () => {
  await mount();
  await uploadAndEdit();
  expect(uploadMosqueImage).toHaveBeenCalledTimes(1);
  expect(uploadMosqueImage).toHaveBeenCalledWith(
    { uri: 'file:///timings.jpg' },
    mosque.placeId,
  );
  expect(TextRecognition.recognize).not.toHaveBeenCalled();
  expect(modal()).toHaveLength(0);
  await press('Save timings');
  await press('Cancel');
  expect(createUser).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(TextInput)[0].props.value).toBe('5:40 AM');

  await press('Save timings');
  await fillProfile();
  createUser.mockRejectedValueOnce(new Error('Unavailable'));
  await press('Create Account');
  expect(modal()).toHaveLength(1);
  expect(input('Username').props.value).toBe('  Example  ');
  expect(save).not.toHaveBeenCalled();

  save.mockRejectedValueOnce(new Error('Unavailable'));
  const submit = button('Create Account').props.onPress;
  await act(async () => {
    await Promise.all([submit(), submit()]);
  });
  expect(createUser).toHaveBeenCalledTimes(2);
  expect(createUser).toHaveBeenLastCalledWith('/users', {
    username: 'Example',
    userId: '846ca839-85df-4c65-b472-545e37d3aabe',
    phoneNumber: '+919876543210',
    deviceId: 'installation-test',
  });
  expect(
    renderer.root.findAllByProps({ children: profile.phoneNumber }).length,
  ).toBeGreaterThan(0);
  expect(modal()).toHaveLength(0);
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({
      mosqueId: 'mosque-1',
      placeId: 'place-1',
      prayerTimes: expect.objectContaining({
        fajr: { azaan: '05:40', jamaat: '05:15', isAzaanEstimated: false },
      }),
      jummaTimes: [expect.objectContaining({ sequence: 1 })],
    }),
  );

  await press('Save timings');
  expect(createUser).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenCalledTimes(2);
  const successModals = renderer.root.findAllByType(SuccessModal);
  expect(successModals).toHaveLength(1);
  expect(successModals[0].props.visible).toBe(true);
  await act(async () => successModals[0].props.onDone());
  for (const children of [
    'Remove image',
    'Change image',
    'Review extracted timings',
  ]) {
    expect(renderer.root.findAllByProps({ children })).toHaveLength(0);
  }
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
  for (const children of ['Update Prayer Timings', '5:40 AM']) {
    expect(renderer.root.findAllByProps({ children }).length).toBeGreaterThan(
      0,
    );
  }
});

test('looks up the device on launch and skips registration for an existing user', async () => {
  lookup.mockResolvedValueOnce({ data: { data: profile } });
  await mount();
  expect(lookup).toHaveBeenCalledWith('/users/installation-test');
  expect(
    renderer.root.findAllByProps({ children: profile.username }).length,
  ).toBeGreaterThan(0);
  await uploadAndEdit();
  const firstTime = renderer.root.findAllByType(TextInput)[0];
  await act(async () => firstTime.props.onChangeText(''));
  await press('Save timings');
  expect(modal()).toHaveLength(0);
  expect(save).not.toHaveBeenCalled();
  await act(async () => firstTime.props.onChangeText('06:00'));
  await press('Save timings');
  expect(modal()).toHaveLength(0);
  expect(createUser).not.toHaveBeenCalled();
  expect(save).toHaveBeenCalledWith(expect.anything());
});

test('validates an Indian mobile number before creating a profile', async () => {
  await mount();
  await uploadAndEdit();
  await press('Save timings');
  await press('Create Account');
  expect(
    renderer.root.findAllByProps({ children: 'Enter your username.' }).length,
  ).toBeGreaterThan(0);
  await act(async () => {
    input('Username').props.onChangeText('Example');
  });
  expect(
    renderer.root.findAllByProps({ children: 'Enter your username.' }),
  ).toHaveLength(0);
  await press('Create Account');
  expect(
    renderer.root.findAllByProps({ children: 'Enter your mobile number.' })
      .length,
  ).toBeGreaterThan(0);
  await act(async () => {
    input('Mobile Number').props.onChangeText('123');
  });
  expect(
    renderer.root.findAllByProps({ children: 'Enter your mobile number.' }),
  ).toHaveLength(0);
  await act(async () => {
    input('Mobile Number').props.onChangeText('1234567890');
  });
  await press('Create Account');
  expect(
    renderer.root.findAll(
      node =>
        node.props.children === 'Enter a valid 10-digit Indian mobile number.',
    ).length,
  ).toBeGreaterThan(0);

  await act(async () => {
    input('Mobile Number').props.onChangeText('+91 98765 43210');
  });
  expect(input('Mobile Number').props.value).toBe('9876543210');
  expect(
    renderer.root.findAllByProps({
      children: 'Enter a valid 10-digit Indian mobile number.',
    }),
  ).toHaveLength(0);
  expect(createUser).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

test('retries a failed lookup without prompting an existing user to register', async () => {
  lookup
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({ data: { data: profile } });
  await mount();
  await uploadAndEdit();
  await press('Save timings');
  expect(lookup).toHaveBeenCalledTimes(2);
  expect(modal()).toHaveLength(0);
  await press('Save timings');
  expect(save).toHaveBeenCalledTimes(1);
  expect(createUser).not.toHaveBeenCalled();
});

test('confirms a create acknowledgement using the same device ID', async () => {
  await mount();
  await uploadAndEdit();
  await press('Save timings');
  await fillProfile();
  createUser.mockResolvedValueOnce({ data: { success: true } });
  lookup.mockResolvedValueOnce({ data: { data: profile } });
  await press('Create Account');
  expect(lookup).toHaveBeenLastCalledWith('/users/installation-test');
  expect(save).toHaveBeenCalledTimes(1);
});

test('prefills the selected SIM number and preserves edits during a retry', async () => {
  const os = Platform.OS;
  const original = NativeModules.PhoneNumberHint;
  let resolveHint!: (value: string) => void;
  const pending = new Promise<string>(resolve => {
    resolveHint = resolve;
  });
  const selectNumber = jest
    .fn()
    .mockResolvedValueOnce('+919876543210')
    .mockReturnValueOnce(pending);
  try {
    await mount();
    Object.assign(Platform, { OS: 'android' });
    NativeModules.PhoneNumberHint = { selectNumber };
    await uploadAndEdit();
    await press('Save timings');
    await act(async () => {
      modal()[0].findByType(Modal).props.onShow();
    });
    const phone = () => input('Mobile Number');
    expect(phone().props.value).toBe('9876543210');
    act(() => {
      button('Choose a SIM number').props.onPress();
    });
    await act(async () => {
      phone().props.onChangeText('+919876543211');
      resolveHint('+919876543212');
    });
    expect(selectNumber).toHaveBeenCalledTimes(2);
    expect(phone().props.value).toBe('9876543211');
  } finally {
    Object.assign(Platform, { OS: os });
    NativeModules.PhoneNumberHint = original;
  }
});

async function openManualEditor() {
  const link = renderer.root
    .findAllByProps({
      accessibilityLabel: 'Add or Update Prayer Timings Manually',
    })
    .find(node => typeof node.props.onPress === 'function')!;
  await act(async () => link.props.onPress());
  const fields = renderer.root.findAllByType(TextInput);
  expect(fields).toHaveLength(12);
  return fields;
}

test('adds and updates timings directly without selecting an image', async () => {
  lookup.mockResolvedValueOnce({ data: { data: profile } });
  await mount();
  const fields = await openManualEditor();
  expect(fields.every(field => field.props.value === '')).toBe(true);
  const values = [
    '05:00',
    '05:15',
    '12:30',
    '13:00',
    '16:00',
    '16:15',
    '18:20',
    '18:25',
    '19:45',
    '20:00',
    '12:45',
    '13:15',
  ];
  await act(async () => {
    fields.forEach((field, i) => field.props.onChangeText(values[i]));
  });
  await press('Save timings');
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      source: 'USER',
      imageUrl: null,
      placeId: mosque.placeId,
    }),
  );
  const existing = await openManualEditor();
  expect(existing[1].props.value).toBe('5:15 AM');
  await act(async () => existing[1].props.onChangeText('5:25 AM'));
  await press('Save timings');
  expect(save).toHaveBeenCalledTimes(2);
  expect(save.mock.calls[1][0].prayerTimes.fajr.jamaat).toContain('5:25');
  expect(launchImageLibrary).not.toHaveBeenCalled();
  expect(uploadMosqueImage).not.toHaveBeenCalled();
});

test('can switch to manual entry after a failed image upload', async () => {
  await mount();
  jest.mocked(uploadMosqueImage).mockRejectedValueOnce(new Error('offline'));
  await selectPhoto();
  await openManualEditor();
  await press('Cancel');
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
  expect(
    renderer.root.findAllByProps({ children: 'Update Prayer Timings' }).length,
  ).toBeGreaterThan(0);
});
