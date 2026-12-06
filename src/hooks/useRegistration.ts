import { useCallback, useEffect, useRef, useState } from 'react';
import * as Keychain from 'react-native-keychain';
import {
  type CreateUser,
  type RegistrationInput,
  type RegistrationSession,
  createUserSession,
  isExpired,
  isRegistrationSession,
} from '../api/userApis/registration';

const options = { service: 'ChatMosqueFinder.contributor' };

export function useRegistration(createUser?: CreateUser) {
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>(
    'checking',
  );
  const [user, setUser] = useState<RegistrationSession['user'] | null>(null);
  const session = useRef<RegistrationSession | null>(null);
  const persisted = useRef(false);
  const creating = useRef<Promise<RegistrationSession> | null>(null);
  const reading = useRef<Promise<void> | null>(null);

  const load = useCallback(() => {
    if (reading.current) return reading.current;
    setStatus('checking');
    reading.current = (async () => {
      try {
        const entry = await Keychain.getGenericPassword(options);
        const saved: unknown = entry ? JSON.parse(entry.password) : null;
        if (isRegistrationSession(saved) && !isExpired(saved)) {
          session.current = saved;
          persisted.current = true;
          setUser(saved.user);
        }
        setStatus('ready');
      } catch {
        setStatus('error');
      } finally {
        reading.current = null;
      }
    })();
    return reading.current;
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const getSession = useCallback(() => {
    const current = session.current;
    return current && persisted.current && !isExpired(current) ? current : null;
  }, []);

  const register = useCallback(
    (input: RegistrationInput) => {
      if (creating.current) return creating.current;
      creating.current = (async () => {
        const current = session.current;
        const registered =
          current && !isExpired(current)
            ? current
            : await createUserSession(input, createUser);
        if (registered !== current) persisted.current = false;
        session.current = registered;
        if (!persisted.current) {
          const saved = await Keychain.setGenericPassword(
            registered.user.id,
            JSON.stringify(registered),
            options,
          );
          if (!saved) throw new Error('Could not store registration session');
          persisted.current = true;
        }
        setUser(registered.user);
        return registered;
      })().finally(() => {
        creating.current = null;
      });
      return creating.current;
    },
    [createUser],
  );

  const invalidate = useCallback(async (rejected: RegistrationSession) => {
    if (session.current !== rejected) return;
    session.current = null;
    persisted.current = false;
    setUser(null);
    try {
      await Keychain.resetGenericPassword(options);
    } catch {
      // The rejected credential stays invalidated for this app session.
    }
  }, []);

  return { status, user, load, register, getSession, invalidate };
}
