import React from 'react';
import { Alert, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import apiInstance from '../src/api/apiInstance';
import { queryClient } from '../src/config/queryClient';
import { ProfileScreen } from '../src/screens/ProfileScreen';
import { contributionHistoryKey } from '../src/services/contributionHistory';
import {
  getInstallationId,
  resetInstallationId,
} from '../src/services/installationId';
import { AppProvider, useApp } from '../src/store/AppContext';

jest.mock('../src/services/installationId', () => ({
  getInstallationId: jest.fn(),
  resetInstallationId: jest.fn(),
}));

jest.mock('../src/api/apiInstance', () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
}));

const profile = {
  userId: 'user-123',
  deviceId: 'installation-old',
  username: 'Tariq',
  phoneNumber: '+919876543210',
};

const mockLookup = jest.mocked(apiInstance.get);
const mockCreate = jest.mocked(apiInstance.post);
const mockGetId = jest.mocked(getInstallationId);
const mockResetId = jest.mocked(resetInstallationId);

let renderer: ReactTestRenderer;
let latestRegistration: ReturnType<typeof useApp>['registration'];

function RegistrationProbe() {
  latestRegistration = useApp().registration;
  return null;
}

async function mount() {
  await act(async () => {
    renderer = create(
      <AppProvider launchComplete={false}>
        <RegistrationProbe />
        <ProfileScreen />
      </AppProvider>,
    );
  });
}

const getAllTexts = () =>
  renderer.root.findAllByType(Text).map(node => node.props.children);

const findLogoutButton = () =>
  renderer.root
    .findAllByProps({
      accessibilityRole: 'button',
      accessibilityLabel: 'Log out',
    })
    .filter(node => typeof node.props.onPress === 'function');

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockGetId.mockResolvedValue('installation-old');
  mockResetId.mockResolvedValue(undefined);
  mockLookup.mockResolvedValue({ data: { data: profile } });
  queryClient.clear();
});

afterEach(async () => {
  await act(async () => renderer?.unmount());
  queryClient.clear();
  jest.restoreAllMocks();
});

test('hides Log out button for guest users', async () => {
  mockLookup.mockResolvedValueOnce({ data: { data: null } });
  await mount();

  expect(getAllTexts()).toContain('Guest User');
  expect(findLogoutButton()).toHaveLength(0);
});

test('cancelling logout confirmation keeps the user signed in', async () => {
  await mount();

  expect(getAllTexts()).toContain('Tariq');
  expect(findLogoutButton()).toHaveLength(1);

  await act(async () => {
    findLogoutButton()[0].props.onPress();
  });

  expect(Alert.alert).toHaveBeenCalledWith(
    'Log out?',
    expect.any(String),
    expect.any(Array),
  );
  expect(mockResetId).not.toHaveBeenCalled();
  expect(latestRegistration.user?.id).toBe('user-123');
});

test('confirming logout clears session, resets installation ID, clears history cache, and allows re-registration', async () => {
  queryClient.setQueryData(contributionHistoryKey('user-123'), {
    pages: [{ data: [], nextCursor: null }],
    pageParams: [null],
  });

  await mount();
  expect(getAllTexts()).toContain('Tariq');

  await act(async () => {
    findLogoutButton()[0].props.onPress();
  });

  const buttons = jest.mocked(Alert.alert).mock.calls.at(-1)![2]!;
  const confirmBtn = buttons.find(btn => btn.text === 'Log out')!;

  await act(async () => {
    confirmBtn.onPress?.();
    await Promise.resolve();
  });

  expect(mockResetId).toHaveBeenCalledTimes(1);
  expect(latestRegistration.getSession()).toBeNull();
  expect(latestRegistration.user).toBeNull();
  expect(
    queryClient.getQueryData(contributionHistoryKey('user-123')),
  ).toBeUndefined();
  expect(getAllTexts()).toContain('Guest User');
  expect(findLogoutButton()).toHaveLength(0);

  // Registering again after logout requests a new installation ID
  mockGetId.mockResolvedValueOnce('installation-new');
  mockCreate.mockResolvedValueOnce({
    data: {
      data: {
        userId: 'user-456',
        deviceId: 'installation-new',
        username: 'Amina',
        phoneNumber: '+919800000001',
      },
    },
  });

  await act(async () => {
    if (!latestRegistration.register)
      throw new Error('Expected legacy registration');
    await latestRegistration.register({
      username: 'Amina',
      mobileNumber: '+919800000001',
    });
  });

  expect(mockCreate).toHaveBeenCalledWith('/users', {
    username: 'Amina',
    phoneNumber: '+919800000001',
    deviceId: 'installation-new',
  });
  expect(latestRegistration.user?.username).toBe('Amina');
});

test('shows an error alert and preserves session when resetting installation ID fails', async () => {
  mockResetId.mockRejectedValueOnce(new Error('Storage error'));
  await mount();

  await act(async () => {
    findLogoutButton()[0].props.onPress();
  });

  const buttons = jest.mocked(Alert.alert).mock.calls.at(-1)![2]!;
  const confirmBtn = buttons.find(btn => btn.text === 'Log out')!;

  await act(async () => {
    confirmBtn.onPress?.();
    await Promise.resolve();
  });

  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Could not log out',
    'Something went wrong while logging out. Please try again.',
  );
  expect(latestRegistration.user?.id).toBe('user-123');
  expect(findLogoutButton()).toHaveLength(1);
});
