import apiInstance from '../apiInstance';

export type RegistrationInput = { username: string; mobileNumber: string };

export type RegistrationSession = {
  user: { id: string; username: string; mobileNumber: string };
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number; // Unix time in milliseconds, when provided by the server.
};

// The adapter maps the documented wire contract to this app's session model.
export type CreateUser = (
  input: RegistrationInput,
  client: typeof apiInstance,
) => Promise<RegistrationSession>;

export class RegistrationUnavailableError extends Error {}

export async function createUserSession(
  input: RegistrationInput,
  createUser?: CreateUser,
): Promise<RegistrationSession> {
  if (!createUser) throw new RegistrationUnavailableError();
  const session = await createUser(input, apiInstance);
  if (!isRegistrationSession(session) || isExpired(session)) {
    throw new Error('Invalid registration session');
  }
  return session;
}

export function isRegistrationSession(
  value: unknown,
): value is RegistrationSession {
  if (typeof value !== 'object' || value === null) return false;
  const session = value as Partial<RegistrationSession>;
  return (
    typeof session.user?.id === 'string' &&
    !!session.user.id.trim() &&
    typeof session.user.username === 'string' &&
    !!session.user.username.trim() &&
    typeof session.user.mobileNumber === 'string' &&
    /^\+[1-9]\d{1,14}$/.test(session.user.mobileNumber) &&
    typeof session.accessToken === 'string' &&
    !!session.accessToken.trim() &&
    (session.refreshToken === undefined ||
      typeof session.refreshToken === 'string') &&
    (session.expiresAt === undefined || Number.isFinite(session.expiresAt))
  );
}

export function isExpired(session: RegistrationSession) {
  return session.expiresAt !== undefined && session.expiresAt <= Date.now();
}
