import React from 'react';
import { Alert, TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { launchImageLibrary } from 'react-native-image-picker';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import {
  uploadMosqueImage,
  updateMosquePrayerTimingsApi,
} from '../src/api/mosqueApis/mosqueApis';
import type { CreateUser } from '../src/api/userApis/registration';
import { Button } from '../src/components/ui';
import { UserRegistrationModal } from '../src/components/UserRegistrationModal';
import { MosqueDetailsScreen } from '../src/screens/MosqueDetailsScreen';
import { AppProvider } from '../src/store/AppContext';
import { PRAYERS } from '../src/utils/prayerConfig';

jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}));

jest.mock('../src/services/mosqueService', () => ({
  getNearbyMosques: jest.fn(async () => []),
}));

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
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

const session = {
  user: {
    id: 'contributor-1',
    username: 'Example',
    mobileNumber: '+919876543210',
  },
  accessToken: 'contributor-access-token',
};

const createUser = jest.fn<ReturnType<CreateUser>, Parameters<CreateUser>>(
  async () => session,
);
const save = jest.mocked(updateMosquePrayerTimingsApi);
let renderer: ReactTestRenderer;

async function mount(withRegistrationApi = true) {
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
      <AppProvider
        createUser={withRegistrationApi ? createUser : undefined}
        launchComplete={false}
      >
        <MosqueDetailsScreen {...props} />
      </AppProvider>,
    );
  });
}

const button = (title: string) =>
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
  const gallery = renderer.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        node.findAll(nodeChild => nodeChild.props.children === 'Gallery')
          .length > 0,
    )
    .at(-1)!;
  await act(async () => gallery.props.onPress());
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
    input('Mobile number with country code').props.onChangeText(
      '+91 98765 43210',
    );
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue(false);
  jest
    .mocked(Keychain.setGenericPassword)
    .mockResolvedValue({ service: 'test', storage: 'keychain' } as never);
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
  ).toEqual(['05:25', '12:35', '16:45', '18:19', '19:35', '13:10']);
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
  await press('Create profile');
  expect(modal()).toHaveLength(1);
  expect(input('Username').props.value).toBe('  Example  ');
  expect(save).not.toHaveBeenCalled();

  save.mockRejectedValueOnce(new Error('Unavailable'));
  const submit = button('Create profile').props.onPress;
  await act(async () => {
    await Promise.all([submit(), submit()]);
  });
  expect(createUser).toHaveBeenCalledTimes(2);
  expect(createUser.mock.lastCall?.[0]).toEqual({
    username: 'Example',
    mobileNumber: '+919876543210',
  });
  expect(Keychain.setGenericPassword).toHaveBeenCalledTimes(1);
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
    session.accessToken,
  );

  await press('Save timings');
  expect(createUser).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenCalledTimes(2);
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Timings saved',
    'Prayer timings were updated for this mosque.',
  );
});

test('uses the saved session after restarting and validates timings before submission', async () => {
  jest.mocked(Keychain.getGenericPassword).mockResolvedValue({
    username: session.user.id,
    password: JSON.stringify(session),
    service: 'test',
    storage: 'keychain',
  } as never);
  await mount();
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
  expect(save).toHaveBeenCalledWith(expect.anything(), session.accessToken);
});

test('validates a country-coded number and blocks saving without a backend adapter', async () => {
  await mount(false);
  await uploadAndEdit();
  await press('Save timings');
  await act(async () => {
    input('Username').props.onChangeText('Example');
    input('Mobile number with country code').props.onChangeText('+91 123');
  });
  await press('Create profile');
  expect(
    renderer.root.findAll(
      node =>
        node.props.children ===
        'Enter a valid mobile number starting with + and its country code.',
    ).length,
  ).toBeGreaterThan(0);

  await fillProfile();
  await press('Create profile');
  expect(
    renderer.root.findAll(
      node =>
        node.props.children ===
        'Profile registration is currently unavailable.',
    ).length,
  ).toBeGreaterThan(0);
  expect(modal()).toHaveLength(1);
  expect(save).not.toHaveBeenCalled();
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('previews the registration modal with incomplete timings in development', async () => {
  await mount();
  await uploadAndEdit();
  await act(async () =>
    renderer.root.findAllByType(TextInput)[0].props.onChangeText(''),
  );
  await press('Save timings');
  expect(modal()).toHaveLength(1);
  expect(button('Create profile').props.disabled).toBe(true);
  expect(createUser).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});
