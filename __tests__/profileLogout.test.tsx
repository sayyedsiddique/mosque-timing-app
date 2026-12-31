import React from 'react';
import { Alert, AppState, Linking, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import apiInstance from '../src/api/apiInstance';
import { queryClient } from '../src/config/queryClient';
import { SettingsScreen, ContactUsScreen } from '../src/screens/SettingsScreen';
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
  delete: jest.fn(),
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

function ProfileFlow() {
  const [page, setPage] = React.useState('Profile');
  if (page === 'ContactUs') return <ContactUsScreen />;
  if (page === 'Settings') {
    const props = { navigation: { navigate: setPage } } as unknown as React.ComponentProps<typeof SettingsScreen>;
    return <SettingsScreen {...props} />;
  }
  return <ProfileScreen onOpenSettings={() => setPage('Settings')} />;
}

async function openSettings() {
  await act(async () => {
    renderer.root.findAllByProps({ accessibilityLabel: 'Settings' })[0].props.onPress();
  });
}

async function mount() {
  await act(async () => {
    renderer = create(
      <AppProvider launchComplete={false}>
        <RegistrationProbe />
        <ProfileFlow />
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

  expect(getAllTexts()).toContain('Settings');
  expect(getAllTexts()).not.toContain('Privacy Policy');
  expect(getAllTexts()).not.toContain('Delete Account');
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

test('opens public pages and waits for deletion confirmation', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await mount();
  expect(getAllTexts()).not.toContain('Delete Account');
  await openSettings();
  const press = (accessibilityLabel: string) =>
    renderer.root.findAllByProps({ accessibilityLabel })[0].props.onPress();
  await press('Privacy Policy');
  expect(open).toHaveBeenCalledWith(
    'https://salahlink-ffa10.web.app/privacy-policy',
  );
  press('Delete Account');
  const buttons = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2];
  expect(buttons?.[0].style).toBe('cancel');
  expect(open).toHaveBeenCalledTimes(1);
  expect(apiInstance.delete).not.toHaveBeenCalled();
  jest.mocked(apiInstance.delete).mockResolvedValueOnce({
    data: { data: { userId: profile.userId, deleted: true, deletedAt: '2026-12-30T18:00:00.000Z' } },
  });
  await act(async () => {
    await buttons?.[1].onPress?.();
  });
  expect(apiInstance.delete).toHaveBeenCalledWith('/users/user-123', {
    data: { deviceId: 'installation-old' },
  });
  expect(open).toHaveBeenCalledTimes(1);
  expect(mockResetId).toHaveBeenCalledTimes(1);
  expect(latestRegistration.user).toBeNull();
  expect(getAllTexts()).not.toContain('Delete Account');
});

test('unconfirmed deletion keeps the session and allows retry', async () => {
  await mount();
  await openSettings();
  jest.mocked(apiInstance.delete).mockResolvedValueOnce({
    data: { data: { userId: 'another-user', deleted: true } },
  });
  renderer.root.findAllByProps({ accessibilityLabel: 'Delete Account' })[0].props.onPress();
  const buttons = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2];
  await act(async () => {
    await buttons?.[1].onPress?.();
  });
  expect(mockResetId).not.toHaveBeenCalled();
  expect(latestRegistration.user?.id).toBe(profile.userId);
  expect(latestRegistration.isDeleting).toBe(false);
  expect(Alert.alert).toHaveBeenLastCalledWith('Delete Account', 'Could not confirm deletion. Please try again.');
});

const deleted = {
  isAxiosError: true,
  response: { status: 410, data: { code: 'ACCOUNT_DELETED' } },
};

test('rotates a deleted installation on startup', async () => {
  mockLookup.mockRejectedValueOnce(deleted);
  await mount();
  expect(mockResetId).toHaveBeenCalled();
  expect(getAllTexts()).toContain('Guest User');
});

test('resuming preserves the profile on failure and clears it on confirmed deletion', async () => {
  const events = jest.spyOn(AppState, 'addEventListener');
  await mount();
  const resume = async () => {
    await act(async () => {
      for (const [type, handler] of events.mock.calls) {
        if (type === 'change') (handler as (state: string) => void)('active');
      }
    });
  };
  mockLookup.mockRejectedValueOnce(new Error('offline'));
  await resume();
  expect(getAllTexts()).toContain('Tariq');
  mockLookup.mockRejectedValueOnce(deleted);
  await resume();
  expect(getAllTexts()).toContain('Guest User');
});

test('guests can launch the policy and browser failures show an alert', async () => {
  mockLookup.mockResolvedValueOnce({ data: { data: null } });
  const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error());
  await mount();
  await openSettings();
  expect(getAllTexts()).not.toContain('Delete Account');
  const policy = renderer.root.findAllByProps({
    accessibilityLabel: 'Privacy Policy',
  })[0];
  await policy.props.onPress();
  expect(open).toHaveBeenCalledWith('https://salahlink-ffa10.web.app/privacy-policy');
  expect(Alert.alert).toHaveBeenCalledWith(
    'Privacy Policy',
    'Unable to open this page. Please try again.',
  );
});

test('Contact Us opens a support email from Settings', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await mount();
  await openSettings();
  await act(async () => {
    renderer.root.findAllByProps({ accessibilityLabel: 'Contact Us' })[0].props.onPress();
  });
  expect(getAllTexts()).toContain('salahlinksupport@gmail.com');
  await renderer.root.findByProps({ title: 'Send email' }).props.onPress();
  expect(open).toHaveBeenCalledWith('mailto:salahlinksupport@gmail.com');
});
