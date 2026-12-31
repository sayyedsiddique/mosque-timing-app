import { AppState } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type RegistrationInput,
  type RegistrationSession,
  createUserSession,
  deleteUserAccount,
  getUserByDeviceId,
} from '../api/userApis/registration';
import { ReactQueryKeys } from '../utils/constantData';
import { queryClient } from '../config/queryClient';
import { contributionHistoryKey } from '../services/contributionHistory';
import {
  getInstallationId,
  resetInstallationId,
} from '../services/installationId';

export function useRegistration() {
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>(
    'checking',
  );
  const [user, setUser] = useState<RegistrationSession['user'] | null>(null);
  const session = useRef<RegistrationSession | null>(null);
  const device = useRef<string | null>(null);
  const creating = useRef<Promise<RegistrationSession> | null>(null);
  const reading = useRef<Promise<void> | null>(null);
  const loggingOut = useRef<Promise<void> | null>(null);
  const deleting = useRef<Promise<void> | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const generation = useRef(0);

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

  const handleDeletion = useCallback(async () => {
    try {
      await logout();
    } catch {
      // A failed storage write cannot make a deleted profile valid again.
      device.current = null;
      session.current = null;
      setUser(null);
      setStatus('error');
    }
    queryClient.removeQueries({ queryKey: ['contributionHistory'] });
    await queryClient.resetQueries({
      queryKey: [ReactQueryKeys.getNearbyMosques],
    });
  }, [logout]);

  const deleteAccount = useCallback(
    (userId: string) => {
      if (deleting.current) return deleting.current;
      const id = device.current;
      if (!id || session.current?.user.id !== userId || loggingOut.current) {
        return Promise.reject(new Error('Account session changed'));
      }
      setIsDeleting(true);
      deleting.current = deleteUserAccount(userId, id)
        .then(async () => {
          if (session.current?.user.id === userId && device.current === id) {
            await handleDeletion();
          }
        })
        .finally(() => {
          deleting.current = null;
          setIsDeleting(false);
        });
      return deleting.current;
    },
    [handleDeletion],
  );

  const load = useCallback(() => {
    if (reading.current) return reading.current;
    const currentGen = ++generation.current;
    setStatus('checking');
    device.current = null;
    reading.current = (async () => {
      const id = await getInstallationId();
      const found = await getUserByDeviceId(id);
      if (generation.current !== currentGen) return;
      if (found === 'deleted') {
        await handleDeletion();
        return;
      }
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
  }, [handleDeletion]);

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

  useEffect(() => {
    if (!user) return;
    const listener = AppState.addEventListener('change', state => {
      const id = device.current;
      if (state !== 'active' || !id || loggingOut.current || deleting.current)
        return;
      const version = generation.current;
      getUserByDeviceId(id)
        .then(result => {
          if (version === generation.current && result === 'deleted') {
            return handleDeletion();
          }
        })
        // Keep the session on transient errors and retry on the next resume.
        .catch(() => {});
    });
    return () => listener.remove();
  }, [handleDeletion, user]);

  return {
    status,
    user,
    load,
    register,
    logout,
    getSession,
    deleteAccount,
    isDeleting,
  };
}
