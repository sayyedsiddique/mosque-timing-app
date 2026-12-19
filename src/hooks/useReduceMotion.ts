import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReduceMotion(initial = false): boolean {
  const [reduceMotion, setReduceMotion] = useState(initial);

  useEffect(() => {
    let waitingForInitialValue = true;
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      enabled => {
        waitingForInitialValue = false;
        setReduceMotion(enabled);
      },
    );

    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (waitingForInitialValue) setReduceMotion(enabled);
      })
      .catch(() => {});

    return () => {
      waitingForInitialValue = false;
      subscription.remove();
    };
  }, []);

  return reduceMotion;
}
