import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

export function useJamaatClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      timer = setTimeout(tick, 60000 - (current.getTime() % 60000));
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
  }, []);
  return now;
}
