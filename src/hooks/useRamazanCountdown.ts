import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { RamazanDay } from '../types/ramazan';
import { nextRamazanEvent } from '../utils/ramazanUtils';

export function useRamazanCountdown(days: RamazanDay[]) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const update = () => setNow(Date.now());
    const onState = (state: string) => {
      clearInterval(timer);
      if (state === 'active') {
        update();
        timer = setInterval(update, 1000);
      }
    };
    onState(AppState.currentState ?? 'active');
    const listener = AppState.addEventListener('change', onState);
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);
  return nextRamazanEvent(days, now);
}
