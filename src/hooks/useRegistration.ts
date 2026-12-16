import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type RegistrationInput,
  type RegistrationSession,
  createUserSession,
  getUserByDeviceId,
} from '../api/userApis/registration';
import { getInstallationId } from '../services/installationId';

export function useRegistration() {
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>(
    'checking',
  );
  const [user, setUser] = useState<RegistrationSession['user'] | null>(null);
  const session = useRef<RegistrationSession | null>(null);
  const device = useRef<string | null>(null);
  const creating = useRef<Promise<RegistrationSession> | null>(null);
  const reading = useRef<Promise<void> | null>(null);

  const load = useCallback(() => {
    if (reading.current) return reading.current;
    setStatus('checking');
    device.current = null;
    reading.current = (async () => {
      const id = await getInstallationId();
      const found = await getUserByDeviceId(id);
      device.current = id;
      session.current = found;
      setUser(found?.user ?? null);
      setStatus('ready');
    })()
      .catch(() => setStatus('error'))
      .finally(() => {
        reading.current = null;
      });
    return reading.current;
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const getSession = useCallback(() => session.current, []);
  const register = useCallback(async (input: RegistrationInput) => {
    if (creating.current) return creating.current;
    if (session.current) return session.current;
    if (!device.current) throw new Error('Profile lookup required');
    creating.current = createUserSession(input, device.current)
      .then(created => {
        session.current = created;
        setUser(created.user);
        return created;
      })
      .finally(() => {
        creating.current = null;
      });
    return creating.current;
  }, []);

  return { status, user, load, register, getSession };
}
