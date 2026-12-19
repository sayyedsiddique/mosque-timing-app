import { useCallback, useEffect, useRef, useState } from 'react';
import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';

function isStateOffline(state: NetInfoState): boolean {
  if (state.isConnected === false) return true;
  if (state.isInternetReachable === false) return true;
  return false;
}

export function useNetworkStatus(onReconnect?: () => void) {
  const [isOffline, setIsOffline] = useState(false);
  const wasOfflineRef = useRef(false);
  const onReconnectRef = useRef(onReconnect);

  useEffect(() => {
    onReconnectRef.current = onReconnect;
  }, [onReconnect]);

  useEffect(() => {
    let active = true;

    const applyState = (state: NetInfoState) => {
      if (!active) return;
      const offline = isStateOffline(state);
      const reconnected = wasOfflineRef.current && !offline;
      wasOfflineRef.current = offline;
      setIsOffline(offline);
      if (reconnected) {
        onReconnectRef.current?.();
      }
    };

    NetInfo.fetch()
      .then(applyState)
      .catch(() => {});

    const unsubscribe = NetInfo.addEventListener(applyState);

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    try {
      const state = await NetInfo.fetch();
      const offline = isStateOffline(state);
      wasOfflineRef.current = offline;
      setIsOffline(offline);
      return !offline;
    } catch {
      return !wasOfflineRef.current;
    }
  }, []);

  return {
    isOffline,
    isConnected: !isOffline,
    checkConnection,
  };
}
