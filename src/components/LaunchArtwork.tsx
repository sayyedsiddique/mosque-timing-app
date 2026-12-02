import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  Platform,
  StyleSheet,
  useAnimatedValue,
} from 'react-native';
import BootSplash from 'react-native-bootsplash';

const artwork = require('../assets/salah-time-splash.png');
const usesNativeArtwork = Platform.OS === 'ios';

type LaunchArtworkProps = {
  appReady: boolean;
  onFinish: () => void;
};

export function LaunchArtwork({ appReady, onFinish }: LaunchArtworkProps) {
  const [laidOut, setLaidOut] = useState(false);
  const [imageStatus, setImageStatus] = useState<
    'loading' | 'ready' | 'failed'
  >('loading');
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const [nativeHidden, setNativeHidden] = useState(false);
  const opacity = useAnimatedValue(1);
  const readyToHideNative = usesNativeArtwork
    ? appReady
    : laidOut && imageStatus !== 'loading';

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then(enabled => {
        if (mounted) setReduceMotion(enabled);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!readyToHideNative || reduceMotion === null) return;

    let mounted = true;
    const frame = requestAnimationFrame(() => {
      BootSplash.hide({ fade: usesNativeArtwork && !reduceMotion })
        .catch(() => BootSplash.hide())
        .catch(error => console.warn('[App] Could not hide the splash.', error))
        .finally(() => {
          if (mounted) setNativeHidden(true);
        });
    });
    return () => {
      mounted = false;
      cancelAnimationFrame(frame);
    };
  }, [readyToHideNative, reduceMotion]);

  useEffect(() => {
    if (!appReady || !nativeHidden) return;
    if (usesNativeArtwork || reduceMotion || imageStatus === 'failed') {
      onFinish();
      return;
    }

    const exit = Animated.timing(opacity, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    });
    exit.start(({ finished }) => {
      if (finished) onFinish();
    });
    return () => exit.stop();
  }, [appReady, imageStatus, nativeHidden, onFinish, opacity, reduceMotion]);

  // The iOS launch storyboard already displays the full artwork.
  if (usesNativeArtwork) return null;

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      onLayout={() => setLaidOut(true)}
      style={[styles.overlay, { opacity }]}
    >
      <Image
        source={artwork}
        resizeMode="cover"
        fadeDuration={0}
        onLoad={() => setImageStatus('ready')}
        onError={() => setImageStatus('failed')}
        style={styles.image}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#043B29',
  },
  image: { width: '100%', height: '100%' },
});
