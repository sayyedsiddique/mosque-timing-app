import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export function useJamaatClock(intervalMs = 60000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, intervalMs - (current.getTime() % intervalMs));
    };
    tick();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') tick();
      else clearTimeout(timer);
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [intervalMs]);
  return now;
}
