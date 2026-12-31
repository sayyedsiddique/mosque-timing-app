import { isAxiosError } from 'axios';
import apiInstance from '../apiInstance';
import { API_ENDPOINTS } from '../apiEndpoints';

export type RegistrationInput = { username: string; mobileNumber: string };
export type RegistrationSession = {
  user: RegistrationInput & { id: string };
};

const users = API_ENDPOINTS.USER.USERS;

function parseProfile(value: unknown, deviceId: string): RegistrationSession {
  const record = value as Record<string, unknown> | null;
  if (
    record?.deviceId !== deviceId ||
    typeof record.userId !== 'string' ||
    !record.userId.trim() ||
    typeof record.username !== 'string' ||
    !record.username.trim() ||
    typeof record.phoneNumber !== 'string' ||
    !record.phoneNumber.trim()
  )
    throw new Error('Invalid device profile');
  return {
    user: {
      id: record.userId,
      username: record.username,
      mobileNumber: record.phoneNumber,
    },
  };
}

export async function getUserByDeviceId(deviceId: string) {
  try {
    const { data } = await apiInstance.get(
      `${users}/${encodeURIComponent(deviceId)}`,
    );
    return data?.data === null ? null : parseProfile(data?.data, deviceId);
  } catch (error) {
    if (
      isAxiosError(error) &&
      error.response?.status === 410 &&
      error.response.data?.code === 'ACCOUNT_DELETED'
    ) return 'deleted' as const;
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export async function createUserSession(
  input: RegistrationInput,
  deviceId: string,
) {
  try {
    const { data } = await apiInstance.post(users, {
      username: input.username.trim(),
      phoneNumber: input.mobileNumber,
      deviceId,
    });
    const profile = data?.data ?? data;
    if (
      profile?.userId &&
      profile.deviceId &&
      profile.username &&
      profile.phoneNumber
    ) {
      return parseProfile(profile, deviceId);
    }
  } catch (error) {
    if (!isAxiosError(error) || error.response?.status !== 409) throw error;
  }
  // A create acknowledgement or duplicate device needs the canonical profile.
  const existing = await getUserByDeviceId(deviceId);
  if (!existing || existing === 'deleted') throw new Error('Could not confirm registration');
  return existing;
}

export async function deleteUserAccount(userId: string, deviceId: string) {
  const { data } = await apiInstance.delete(
    `${users}/${encodeURIComponent(userId)}`,
    {
      data: { deviceId },
    },
  );
  if (data?.data?.deleted !== true || data.data.userId !== userId) {
    throw new Error('Account deletion was not confirmed');
  }
}
