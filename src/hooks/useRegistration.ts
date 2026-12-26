import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type RegistrationInput,
  type RegistrationSession,
  createUserSession,
  getUserByDeviceId,
} from '../api/userApis/registration';
import { queryClient } from '../config/queryClient';
import { contributionHistoryKey } from '../services/contributionHistory';
import {
  getInstallationId,
  resetInstallationId,
} from '../services/installationId';

import { accountsEnabled } from '../auth/mode';
import { useAccount } from '../auth/useAccount';
export const useRegistration = accountsEnabled
  ? useAccount
  : useLegacyRegistration;
function useLegacyRegistration() {
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>(
    'checking',
  );
  const [user, setUser] = useState<RegistrationSession['user'] | null>(null);
  const session = useRef<RegistrationSession | null>(null);
  const device = useRef<string | null>(null);
  const creating = useRef<Promise<RegistrationSession> | null>(null);
  const reading = useRef<Promise<void> | null>(null);
  const loggingOut = useRef<Promise<void> | null>(null);
  const generation = useRef(0);

  const load = useCallback(() => {
    if (reading.current) return reading.current;
    const currentGen = ++generation.current;
    setStatus('checking');
    device.current = null;
    reading.current = (async () => {
      const id = await getInstallationId();
      const found = await getUserByDeviceId(id);
      if (generation.current !== currentGen) return;
      device.current = id;
      session.current = found;
      setUser(found?.user ?? null);
      setStatus('ready');
    })()
      .catch(() => {
        if (generation.current === currentGen) setStatus('error');
      })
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
    const id = device.current ?? (await getInstallationId());
    device.current = id;
    creating.current = createUserSession(input, id)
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

  const logout = useCallback(() => {
    if (loggingOut.current) return loggingOut.current;
    if (creating.current) return creating.current.then(() => undefined);
    const previousUserId = session.current?.user.id;
    generation.current += 1;
    loggingOut.current = (async () => {
      await resetInstallationId();
      device.current = null;
      session.current = null;
      setUser(null);
      setStatus('ready');
      if (previousUserId) {
        queryClient.removeQueries({
          queryKey: contributionHistoryKey(previousUserId),
        });
      }
    })().finally(() => {
      loggingOut.current = null;
    });
    return loggingOut.current;
  }, []);

  return {
    perform: undefined,
    status,
    user,
    load,
    register,
    logout,
    getSession,
  };
}
