import { useRef, useCallback, useEffect, useState } from 'react';
import { queryClient } from '../config/queryClient';
import { contributionHistoryKey } from '../services/contributionHistory';
import type { RegistrationSession } from '../api/userApis/registration';
import {
  execute,
  restore,
  signOut,
  watchExpiry,
  type Operation,
} from './client';

export function useAccount() {
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>(
    'checking',
  );
  const [user, setUser] = useState<RegistrationSession['user'] | null>(null);
  const current = useRef<RegistrationSession | null>(null);
  const busy = useRef(false);
  const apply = useCallback((s: RegistrationSession | null) => {
    const old = current.current?.user.id;
    current.current = s;
    setUser(s?.user ?? null);
    setStatus('ready');
    if (old && old !== s?.user.id)
      queryClient.removeQueries({ queryKey: contributionHistoryKey(old) });
  }, []);
  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setStatus('checking');
    try {
      apply(await restore());
    } catch {
      setStatus('error');
    } finally {
      busy.current = false;
    }
  }, [apply]);
  useEffect(() => {
    load();
    return watchExpiry(() => apply(null));
  }, [load, apply]);
  const perform = useCallback(
    async (action: Operation, body: Record<string, string>) => {
      if (busy.current) throw new Error('busy');
      busy.current = true;
      try {
        const result = await execute(action, body);
        if (typeof result !== 'string') apply(result);
        return result;
      } finally {
        busy.current = false;
      }
    },
    [apply],
  );
  const logout = useCallback(async () => {
    if (busy.current) throw new Error('busy');
    busy.current = true;
    try {
      await signOut();
    } finally {
      busy.current = false;
    }
  }, []);
  const getSession = useCallback(() => current.current, []);
  return {
    status,
    user,
    load,
    getSession,
    perform,
    logout,
    register: undefined,
  };
}
