import React from 'react';
import { Alert, Text, TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import apiInstance from '../src/api/apiInstance';
import { updateMosquePrayerTimingsApi } from '../src/api/mosqueApis/mosqueApis';
import { Button } from '../src/components/ui';
import { queryClient } from '../src/config/queryClient';
import { MosqueDetailsScreen } from '../src/screens/MosqueDetailsScreen';
import { AppProvider } from '../src/store/AppContext';
import type { Mosque } from '../src/types';

jest.mock('../src/services/installationId', () => ({
  getInstallationId: async () => 'installation-edit-test',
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

const mosque: Mosque = {
  mosqueId: 'mosque-1',
  placeId: 'place-1',
  name: 'Masjid-e-Noor',
  address: 'Main Road',
  latitude: 20,
  longitude: 70,
  distanceKm: 0.8,
  isVerified: true,
  timingAvailable: true,
  prayerTimings: [
    { prayer: 'Fajr', azaan: '05:00', jamaat: '05:15' },
    { prayer: 'Dhuhr', azaan: '12:30', jamaat: '13:00' },
    { prayer: 'Asr', azaan: '16:15', jamaat: '16:30' },
    { prayer: 'Maghrib', azaan: '18:05', jamaat: '18:10' },
    { prayer: 'Isha', azaan: '19:30', jamaat: '20:00' },
    { prayer: 'Jummah', azaan: '12:45', jamaat: '13:30' },
  ],
};

const profile = {
  userId: 'contributor-1',
  deviceId: 'installation-edit-test',
  username: 'Tariq',
  phoneNumber: '+919876543210',
};

const lookup = jest.mocked(apiInstance.get);
const save = jest.mocked(updateMosquePrayerTimingsApi);
let renderer: ReactTestRenderer;

async function mount(details: Mosque = mosque) {
  const props: React.ComponentProps<typeof MosqueDetailsScreen> = {
    navigation: {} as React.ComponentProps<
      typeof MosqueDetailsScreen
    >['navigation'],
    route: {
      key: 'details',
      name: 'MosqueDetails',
      params: { mosqueDetails: details },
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

const pressableWithLabel = (label: string) =>
  renderer.root
    .findAllByProps({ accessibilityLabel: label })
    .find(node => typeof node.props.onPress === 'function')!;

const inputWithLabel = (label: string) =>
  renderer.root
    .findAllByType(TextInput)
    .find(node => node.props.accessibilityLabel === label)!;

const button = (title: string) =>
  renderer.root.findAllByType(Button).find(node => node.props.title === title)!;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  lookup.mockResolvedValue({ data: { data: profile } });
  save.mockResolvedValue({});
});

afterEach(async () => {
  await act(async () => renderer?.unmount());
  queryClient.clear();
  jest.restoreAllMocks();
});

test('shows the schedule contributor only on the details screen', async () => {
  await mount({
    ...mosque,
    effectiveFrom: '2026-01-01',
    updatedBy: { username: 'Aamir' },
  });
  const label = { children: 'Updated By: Aamir' };
  expect(renderer.root.findAllByProps(label).length).toBeGreaterThan(0);
  const capture = renderer.root.findByProps({ testID: 'prayer-timings-image' });
  expect(capture.findAllByProps(label)).toHaveLength(0);
});

test('shows Edit on the table, hides it in the share card, and shows sawab message', async () => {
  await mount();
  expect(pressableWithLabel('Edit')).toBeTruthy();

  const capture = renderer.root.findByProps({ testID: 'prayer-timings-image' });
  expect(capture.findAllByProps({ accessibilityLabel: 'Edit' })).toHaveLength(
    0,
  );
  expect(
    renderer.root.findAllByProps({
      children: 'Help Others Pray, Earn Be-hisaab Sawaab',
    }).length,
  ).toBeGreaterThan(0);
  expect(
    renderer.root.findAllByProps({
      children:
        '“One who guides to something good has a reward similar to that of its doer.”\n— Sahih Muslim 1893a',
    }).length,
  ).toBeGreaterThan(0);
});

test('replaces the empty timings table with the featured message when timings are unavailable', async () => {
  await mount({
    ...mosque,
    timingAvailable: false,
    prayerTimings: [],
  });

  expect(
    renderer.root.findAllByProps({ children: 'Prayer Timings' }),
  ).toHaveLength(0);
  expect(
    renderer.root
      .findAllByType(Text)
      .filter(
        node =>
          node.props.children === 'Help Others Pray, Earn Be-hisaab Sawaab',
      ),
  ).toHaveLength(1);
  expect(
    renderer.root
      .findAllByType(Text)
      .filter(
        node =>
          node.props.children ===
          '“One who guides to something good has a reward similar to that of its doer.”\n— Sahih Muslim 1893a',
      ),
  ).toHaveLength(1);
  expect(
    renderer.root
      .findAllByType(Text)
      .filter(node => node.props.children === 'Timings unavailable'),
  ).toHaveLength(1);
  expect(
    renderer.root
      .findAllByType(Text)
      .filter(node => node.props.children === 'Update Prayer Timings'),
  ).toHaveLength(1);
});

test('displays formatted Last Updated date and hides outdated banner when under 10 days old', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-23T06:00:00Z'));
  try {
    await mount({
      ...mosque,
      timezone: 'UTC',
      effectiveFrom: '2026-12-14',
    });

    const lastUpdatedTexts = renderer.root
      .findAllByType(Text)
      .map(node => node.props.children)
      .filter(
        children =>
          Array.isArray(children) &&
          children.join('') === 'Last Updated: 14-12-26',
      );
    expect(lastUpdatedTexts.length).toBeGreaterThan(0);
    expect(
      renderer.root.findAllByProps({ testID: 'outdated-timings-card' }),
    ).toHaveLength(0);
  } finally {
    jest.useRealTimers();
  }
});

test('shows outdated timings banner when effectiveFrom is 10 or more days old', async () => {
  jest.useFakeTimers().setSystemTime(new Date('2026-12-23T06:00:00Z'));
  try {
    await mount({
      ...mosque,
      timezone: 'UTC',
      effectiveFrom: '2026-12-13',
    });

    expect(
      renderer.root.findAllByProps({ testID: 'outdated-timings-card' }).length,
    ).toBeGreaterThan(0);
    const lastUpdatedTexts = renderer.root
      .findAllByType(Text)
      .map(node => node.props.children)
      .filter(
        children =>
          Array.isArray(children) &&
          children.join('') === 'Last Updated: 13-12-26',
      );
    expect(lastUpdatedTexts.length).toBeGreaterThan(0);
  } finally {
    jest.useRealTimers();
  }
});

test('edits existing prayer timings inline and saves with USER source', async () => {
  await mount();
  await act(async () => pressableWithLabel('Edit').props.onPress());

  expect(inputWithLabel('Fajr Azaan').props.value).toBe('5:00 AM');
  expect(inputWithLabel('Fajr Jamaat').props.value).toBe('5:15 AM');
  expect(inputWithLabel('Dhuhr Jamaat').props.value).toBe('1:00 PM');

  await act(async () => {
    inputWithLabel('Fajr Jamaat').props.onChangeText('5:25 AM');
  });

  await act(async () => button('Save timings').props.onPress());

  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      mosqueId: 'mosque-1',
      userId: 'contributor-1',
      placeId: 'place-1',
      source: 'USER',
      imageUrl: null,
      prayerTimes: expect.objectContaining({
        fajr: { azaan: '05:00', jamaat: '05:25', isAzaanEstimated: false },
        dhuhr: { azaan: '12:30', jamaat: '13:00', isAzaanEstimated: false },
      }),
      jummaTimes: [
        {
          sequence: 1,
          azaan: '12:45',
          jamaat: '13:30',
          isAzaanEstimated: false,
        },
      ],
    }),
  );

  expect(
    renderer.root.findAllByProps({ children: 'Updated By: Tariq' }).length,
  ).toBeGreaterThan(0);
  // Exits edit mode and renders the updated time in 12-hour format
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
  expect(
    renderer.root.findAllByProps({ children: '5:25 AM' }).length,
  ).toBeGreaterThan(0);
});

test('cancels inline editing without changing displayed times or calling API', async () => {
  await mount();
  await act(async () => pressableWithLabel('Edit').props.onPress());
  await act(async () => {
    inputWithLabel('Fajr Jamaat').props.onChangeText('5:45 AM');
  });
  await act(async () => button('Cancel').props.onPress());

  expect(save).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
  expect(
    renderer.root.findAllByProps({ children: '5:15 AM' }).length,
  ).toBeGreaterThan(0);
  expect(renderer.root.findAllByProps({ children: '5:45 AM' })).toHaveLength(0);
});

test('validates edited timings before saving and shows exact invalid fields in themed modal', async () => {
  await mount();
  await act(async () => pressableWithLabel('Edit').props.onPress());
  await act(async () => {
    inputWithLabel('Isha Azaan').props.onChangeText('invalid');
    inputWithLabel('Maghrib Jamaat').props.onChangeText('');
  });
  await act(async () => button('Save timings').props.onPress());

  expect(save).not.toHaveBeenCalled();
  expect(Alert.alert).not.toHaveBeenCalled();

  const modal = renderer.root.findByProps({
    testID: 'timings-incomplete-modal',
  });
  expect(modal).toBeTruthy();

  const modalTexts = modal
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children ?? ''),
    );
  expect(modalTexts).toContain('Timings incomplete');
  expect(modalTexts).toContain('Isha');
  expect(modalTexts).toContain('Azaan invalid');
  expect(modalTexts).toContain('Maghrib');
  expect(modalTexts).toContain('Jamaat missing');

  // Dismiss modal and verify fixing a field clears its error state
  await act(async () => pressableWithLabel('Fix timings').props.onPress());
  expect(
    renderer.root.findAllByProps({ testID: 'timings-incomplete-modal' }),
  ).toHaveLength(0);

  await act(async () => {
    inputWithLabel('Isha Azaan').props.onChangeText('7:30 PM');
    inputWithLabel('Maghrib Jamaat').props.onChangeText('6:10 PM');
  });
  await act(async () => button('Save timings').props.onPress());
  expect(save).toHaveBeenCalledTimes(1);
});

test('allows saving edited prayer timings when Jummah fields are empty', async () => {
  await mount();
  await act(async () => pressableWithLabel('Edit').props.onPress());
  await act(async () => {
    inputWithLabel('Jummah Azaan').props.onChangeText('');
    inputWithLabel('Jummah Jamaat').props.onChangeText('');
  });
  await act(async () => button('Save timings').props.onPress());

  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      source: 'USER',
      jummaTimes: [],
    }),
  );
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(0);
});

test('allows OCR payload submission when Jummah timing is absent', () => {
  const {
    buildPrayerTimingPayload,
  } = require('../src/utils/prayerTimingSubmission');
  const payload = buildPrayerTimingPayload(
    mosque,
    [
      { prayer: 'Fajr', azaan: '5:00 AM', jamaat: '5:15 AM' },
      { prayer: 'Dhuhr', azaan: '12:30 PM', jamaat: '1:00 PM' },
      { prayer: 'Asr', azaan: '4:15 PM', jamaat: '4:30 PM' },
      { prayer: 'Maghrib', azaan: '6:05 PM', jamaat: '6:10 PM' },
      { prayer: 'Isha', azaan: '7:30 PM', jamaat: '8:00 PM' },
    ],
    new Date('2026-12-20T10:00:00Z'),
    'OCR',
  );
  expect(payload).not.toBeNull();
  expect(payload?.jummaTimes).toEqual([]);
});

test('accepts flexible 12-hour manual inputs and rejects out-of-range 12-hour times', () => {
  const {
    buildPrayerTimingPayload,
    getPrayerTimingValidationIssues,
  } = require('../src/utils/prayerTimingSubmission');
  const payload = buildPrayerTimingPayload(
    mosque,
    [
      { prayer: 'Fajr', azaan: '05: 05 am', jamaat: '5.20 A.M.' },
      { prayer: 'Dhuhr', azaan: '12:00 PM', jamaat: '1: 05pm' },
      { prayer: 'Asr', azaan: '3:25  PM', jamaat: '3:45 p.m.' },
      { prayer: 'Maghrib', azaan: '05: 48 PM', jamaat: '05: 51 PM' },
      { prayer: 'Isha', azaan: '7:55 pm', jamaat: '12:00 AM' },
    ],
    new Date('2026-12-20T10:00:00Z'),
    'OCR',
  );
  expect(payload?.prayerTimes).toEqual({
    fajr: { azaan: '05:05', jamaat: '05:20', isAzaanEstimated: false },
    dhuhr: { azaan: '12:00', jamaat: '13:05', isAzaanEstimated: false },
    asr: { azaan: '15:25', jamaat: '15:45', isAzaanEstimated: false },
    maghrib: { azaan: '17:48', jamaat: '17:51', isAzaanEstimated: false },
    isha: { azaan: '19:55', jamaat: '00:00', isAzaanEstimated: false },
  });

  const issues = getPrayerTimingValidationIssues([
    { prayer: 'Fajr', azaan: '0:30 AM', jamaat: '5:15 AM' },
    { prayer: 'Dhuhr', azaan: '12:30 PM', jamaat: '13:00 PM' },
    { prayer: 'Asr', azaan: '4:15 PM', jamaat: '4:30 PM' },
    { prayer: 'Maghrib', azaan: '6:05 PM', jamaat: '6:10 PM' },
    { prayer: 'Isha', azaan: '7:30 PM', jamaat: '8:00 PM' },
  ]);
  expect(issues).toEqual([
    { prayer: 'Fajr', errors: [{ field: 'azaan', reason: 'invalid' }] },
    { prayer: 'Dhuhr', errors: [{ field: 'jamaat', reason: 'invalid' }] },
  ]);
});

test('Update Prayer Timings offers Edit Existing Timings when timings exist', async () => {
  await mount();
  const update = renderer.root
    .findAll(
      node =>
        typeof node.props.onPress === 'function' &&
        node.findAllByProps({ children: 'Update Prayer Timings' }).length > 0,
    )
    .at(-1)!;
  await act(async () => update.props.onPress());

  const options = jest.mocked(Alert.alert).mock.calls.at(-1)![2]!;
  expect(options.map(o => o.text)).toEqual([
    'Choose from Gallery',
    'Take Photo',
    'Edit Existing Timings',
    'Cancel',
  ]);

  const editOption = options.find(o => o.text === 'Edit Existing Timings')!;
  await act(async () => editOption.onPress!());
  expect(renderer.root.findAllByType(TextInput)).toHaveLength(12);
});

test('steps only the selected time by one minute per tap, including midnight', async () => {
  await mount();
  await act(async () => pressableWithLabel('Edit').props.onPress());
  await act(async () => {
    const minus = pressableWithLabel('Fajr Azaan − 1 min');
    minus.props.onPress();
    minus.props.onPress();
  });
  expect(inputWithLabel('Fajr Azaan').props.value).toBe('4:58 AM');
  expect(inputWithLabel('Fajr Jamaat').props.value).toBe('5:15 AM');
  await act(async () => {
    inputWithLabel('Isha Jamaat').props.onChangeText('23:59');
  });
  await act(async () =>
    pressableWithLabel('Isha Jamaat + 1 min').props.onPress(),
  );
  expect(inputWithLabel('Isha Jamaat').props.value).toBe('12:00 AM');
  await act(async () =>
    pressableWithLabel('Isha Jamaat − 1 min').props.onPress(),
  );
  expect(inputWithLabel('Isha Jamaat').props.value).toBe('11:59 PM');
});
