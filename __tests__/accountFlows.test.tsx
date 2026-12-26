import { queryClient } from '../src/config/queryClient';
import React from 'react';
import { TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppProvider } from '../src/store/AppContext';
import { AccountModal } from '../src/auth/AccountModal';
import {
  accountHistory,
  accountSubmit,
  execute,
  googleToken,
  restore,
  signOut,
} from '../src/auth/client';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: {
    configure: jest.fn(),
    hasPlayServices: jest.fn(),
    hasPreviousSignIn: jest.fn(() => false),
    signIn: jest.fn(),
  },
}));
jest.mock('../src/api/mosqueApis/mosqueApis', () => ({
  getNearbyMosques: jest.fn(async () => []),
}));
jest.mock('../src/auth/mode', () => ({
  accountsEnabled: true,
  useMockAuth: true,
  useDemoGoogle: true,
}));
jest.mock('react-native-keychain', () => {
  const values = new Map<string, string>();
  return {
    clearTestData: () => values.clear(),
    getGenericPassword: async ({ service }: { service: string }) =>
      values.has(service) ? { password: values.get(service) } : false,
    setGenericPassword: async (
      _: string,
      v: string,
      { service }: { service: string },
    ) => {
      values.set(service, v);
      return true;
    },
    resetGenericPassword: async ({ service }: { service: string }) =>
      values.delete(service),
  };
});
beforeEach(() => jest.requireMock('react-native-keychain').clearTestData());
afterEach(async () => {
  await signOut();
  queryClient.clear();
});
const pin = '48297106',
  phoneNumber = '+919876543210',
  newPin = '82092741';
test('mobile signup, saved session, Google linking and isolated contribution history', async () => {
  const user = await execute('REGISTER', {
    username: 'Member',
    phoneNumber,
    pin,
  });
  expect(await restore()).toEqual(user);
  const time = { azaan: '12:00', jamaat: '12:30', isAzaanEstimated: false };
  await accountSubmit({
    mosqueName: 'Test',
    placeId: 'one',
    mosqueId: null,
    timezone: 'Asia/Kolkata',
    effectiveFrom: '2026-12-26',
    effectiveUntil: null,
    source: 'manual',
    imageUrl: null,
    remarks: null,
    prayerTimes: {
      fajr: time,
      dhuhr: time,
      asr: time,
      maghrib: time,
      isha: time,
    },
    jummaTimes: [],
  });
  expect((await accountHistory(null)).data).toHaveLength(1);
  const idToken = (await googleToken())!;
  const linked = await execute('LINK_GOOGLE', { currentPin: pin, idToken });
  await signOut();
  expect(await restore()).toBeNull();
  await expect(
    execute('LOGIN', { phoneNumber, pin: newPin }),
  ).rejects.toMatchObject({ status: 401 });
  await expect(
    execute('REGISTER', { phoneNumber, pin, username: 'Another' }),
  ).rejects.toMatchObject({ status: 409 });
  expect(await execute('GOOGLE', { idToken })).toEqual(linked);
  expect((await accountHistory(null)).data).toHaveLength(1);
  await signOut();
  await execute('REGISTER', {
    username: 'Other',
    phoneNumber: '+919876543211',
    pin,
  });
  expect((await accountHistory(null)).data).toHaveLength(0);
  await expect(
    execute('LINK_GOOGLE', { currentPin: pin, idToken }),
  ).rejects.toMatchObject({ status: 409 });
  await signOut();
});
test('Google signup, link mobile, change PIN, one-use recovery and linked Google reset', async () => {
  const idToken = (await googleToken())!;
  await execute('GOOGLE', { idToken });
  const linked = await execute('LINK_MOBILE', {
    idToken,
    phoneNumber,
    pin,
  });
  await execute('CHANGE_PIN', { currentPin: pin, newPin });
  expect(await restore()).toBeNull();
  expect(await execute('LOGIN', { phoneNumber, pin: newPin })).toEqual(linked);
  const recoveryCode = (await execute('RECOVERY', {
    currentPin: newPin,
  })) as string;
  await signOut();
  await execute('RESET', { phoneNumber, recoveryCode, newPin: pin });
  await expect(
    execute('RESET', { phoneNumber, recoveryCode, newPin }),
  ).rejects.toMatchObject({ status: 401 });
  await execute('RESET', { idToken, newPin });
  expect(await execute('LOGIN', { phoneNumber, pin: newPin })).toEqual(linked);
});

test('registration form checks PIN confirmation before resuming a pending contribution once', async () => {
  const onLogin = jest.fn(),
    onClose = jest.fn();
  let renderer: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      <AppProvider launchComplete={false}>
        <AccountModal onLogin={onLogin} onClose={onClose} />
      </AppProvider>,
    );
  });
  const press = async (label: string) => {
    await act(async () => {
      await renderer.root
        .findAll(n => typeof n.props.onPress === 'function')
        .find(n => n.props.accessibilityLabel === label)!
        .props.onPress();
    });
  };
  await press('Create Account');
  const fill = async (values: string[]) => {
    await act(async () => {
      renderer.root
        .findAllByType(TextInput)
        .forEach((n, i) => n.props.onChangeText(values[i]));
    });
  };
  await fill(['Example', '9876543212', pin, newPin]);
  await press('Create Account');
  expect(onLogin).not.toHaveBeenCalled();
  await fill(['Example', '9876543212', pin, pin]);
  await press('Create Account');
  expect(onLogin).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);
  await act(async () => renderer.unmount());
});

test('native picker with local backend separates accounts and requires the linked Google identity for reset', async () => {
  const mode = jest.requireMock('../src/auth/mode');
  const config = jest.requireMock('react-native-config');
  const { GoogleSignin } = jest.requireMock(
    '@react-native-google-signin/google-signin',
  );
  mode.useDemoGoogle = false;
  config.GOOGLE_IOS_CLIENT_ID = 'test.apps.googleusercontent.com';
  const pick = async (id: string) => {
    GoogleSignin.signIn.mockResolvedValueOnce({
      type: 'success',
      data: {
        idToken: null,
        user: {
          id,
          name: 'User ' + id,
          email: id + '@example.org',
          photo: 'https://example.org/' + id,
        },
      },
    });
    return (await googleToken())!;
  };
  try {
    GoogleSignin.signIn.mockResolvedValueOnce({ type: 'cancelled' });
    expect(await googleToken()).toBeNull();
    const a = await execute('GOOGLE', { idToken: await pick('A') });
    expect(a).toMatchObject({
      user: {
        email: 'A@example.org',
        username: 'User A',
        profileImage: 'https://example.org/A',
      },
    });
    await expect(
      execute('LINK_MOBILE', { idToken: await pick('B'), phoneNumber, pin }),
    ).rejects.toMatchObject({ status: 401 });
    const linked = await execute('LINK_MOBILE', {
      idToken: await pick('A'),
      phoneNumber,
      pin,
    });
    await signOut();
    const b = await execute('GOOGLE', { idToken: await pick('B') });
    expect(b).not.toEqual(a);
    await signOut();
    await expect(
      execute('RESET', { idToken: await pick('B'), newPin }),
    ).rejects.toMatchObject({ status: 401 });
    expect(await execute('GOOGLE', { idToken: await pick('A') })).toEqual(
      linked,
    );
  } finally {
    mode.useDemoGoogle = true;
    delete config.GOOGLE_IOS_CLIENT_ID;
  }
});
