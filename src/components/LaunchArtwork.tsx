import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
} from 'react-native';
import BootSplash from 'react-native-bootsplash';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';

export const SPLASH_CONFIG = {
  appNamePrimary: 'Masjid',
  appNameAccent: 'Time',
  subtitle: 'Your Nearby Mosques &\nPrayer Timings',
};

const splashBg = require('../assets/splash-bg.png');
const DESIGN_WIDTH = 850;
const DESIGN_HEIGHT = 1850;

type LaunchArtworkProps = {
  appReady: boolean;
  onFinish: () => void;
};

export function LaunchArtwork({ appReady, onFinish }: LaunchArtworkProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [imageStatus, setImageStatus] = useState<
    'loading' | 'ready' | 'failed'
  >('loading');
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const [nativeHidden, setNativeHidden] = useState(false);
  const opacity = useAnimatedValue(1);
  const progress = useRef(new Animated.Value(0)).current;
  const laidOut = size.width > 0 && size.height > 0;
  const readyToHideNative = laidOut && imageStatus !== 'loading';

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
      BootSplash.hide({ fade: false })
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

  // Initial smooth loading progress up to 78% while app boots
  useEffect(() => {
    if (!nativeHidden || reduceMotion === null) return;
    if (reduceMotion) {
      progress.setValue(0.8);
      return;
    }
    const intro = Animated.timing(progress, {
      toValue: 0.78,
      duration: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    intro.start();
    return () => intro.stop();
  }, [nativeHidden, progress, reduceMotion]);

  // Complete progress bar to 100% when appReady, then fade out
  useEffect(() => {
    if (!appReady || !nativeHidden || reduceMotion === null) return;
    if (reduceMotion || imageStatus === 'failed') {
      progress.setValue(1);
      onFinish();
      return;
    }

    let cancelled = false;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    let exitAnim: Animated.CompositeAnimation | undefined;

    const complete = Animated.timing(progress, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    complete.start(({ finished }) => {
      if (!finished || cancelled) return;
      holdTimer = setTimeout(() => {
        if (cancelled) return;
        exitAnim = Animated.timing(opacity, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        });
        exitAnim.start(result => {
          if (result.finished && !cancelled) onFinish();
        });
      }, 120);
    });

    return () => {
      cancelled = true;
      complete.stop();
      if (holdTimer) clearTimeout(holdTimer);
      exitAnim?.stop();
    };
  }, [appReady, imageStatus, nativeHidden, onFinish, opacity, progress, reduceMotion]);

  const scaleX = size.width / DESIGN_WIDTH;
  const scaleY = size.height / DESIGN_HEIGHT;
  const textScale = Math.min(scaleX, scaleY);

  const titleTop = 832 * scaleY;
  const subtitleTop = 948 * scaleY;
  const dividerTop = 1064 * scaleY;
  const dividerWidth = Math.round(370 * scaleX);
  const barWidth = Math.round(388 * scaleX);
  const barHeight = Math.max(7, Math.round(14 * scaleY));
  const barTop = 1656 * scaleY;

  const fillTranslateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-barWidth, 0],
  });

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width, height });
      }}
      style={[styles.overlay, { opacity }]}
    >
      <Image
        source={splashBg}
        resizeMode="stretch"
        fadeDuration={0}
        onLoad={() => setImageStatus('ready')}
        onError={() => setImageStatus('failed')}
        style={styles.image}
      />

      {laidOut && (
        <>
          <View style={[styles.centerSlot, { top: titleTop }]}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.title,
                {
                  fontSize: Math.round(92 * textScale),
                  lineHeight: Math.round(104 * textScale),
                },
              ]}
            >
              <Text style={styles.titlePrimary}>
                {SPLASH_CONFIG.appNamePrimary}
              </Text>
              <Text style={styles.titleAccent}>
                {SPLASH_CONFIG.appNameAccent}
              </Text>
            </Text>
          </View>

          <View style={[styles.centerSlot, { top: subtitleTop }]}>
            <Text
              style={[
                styles.subtitle,
                {
                  fontSize: Math.round(37 * textScale),
                  lineHeight: Math.round(50 * textScale),
                },
              ]}
            >
              {SPLASH_CONFIG.subtitle}
            </Text>
          </View>

          <View
            pointerEvents="none"
            style={[styles.centerSlot, { top: dividerTop }]}
          >
            <Svg width={dividerWidth} height={22}>
              <Defs>
                <LinearGradient id="goldLineL" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#D6B25E" stopOpacity={0} />
                  <Stop offset="1" stopColor="#E6C978" stopOpacity={0.9} />
                </LinearGradient>
                <LinearGradient id="goldLineR" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#E6C978" stopOpacity={0.9} />
                  <Stop offset="1" stopColor="#D6B25E" stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect
                x={0}
                y={10.5}
                width={dividerWidth * 0.41}
                height={1}
                fill="url(#goldLineL)"
              />
              <Rect
                x={dividerWidth * 0.59}
                y={10.5}
                width={dividerWidth * 0.41}
                height={1}
                fill="url(#goldLineR)"
              />
              <Path
                d={`M ${dividerWidth / 2 - 12} 17 C ${dividerWidth / 2 - 12} 9, ${dividerWidth / 2 - 5} 6, ${dividerWidth / 2} 2 C ${dividerWidth / 2 + 5} 6, ${dividerWidth / 2 + 12} 9, ${dividerWidth / 2 + 12} 17`}
                stroke="#E6C978"
                strokeWidth={1.3}
                fill="none"
              />
              <Polygon
                points={`${dividerWidth / 2},8 ${dividerWidth / 2 + 1.3},11.4 ${dividerWidth / 2 + 4.8},11.4 ${dividerWidth / 2 + 2},13.5 ${dividerWidth / 2 + 3},16.8 ${dividerWidth / 2},14.8 ${dividerWidth / 2 - 3},16.8 ${dividerWidth / 2 - 2},13.5 ${dividerWidth / 2 - 4.8},11.4 ${dividerWidth / 2 - 1.3},11.4`}
                fill="#E6C978"
              />
            </Svg>
          </View>

          <View
            pointerEvents="none"
            style={[styles.centerSlot, { top: barTop }]}
          >
            <View
              style={[
                styles.progressGlowWrap,
                {
                  width: barWidth,
                  height: barHeight,
                  borderRadius: barHeight / 2,
                },
              ]}
            >
              <View
                style={[
                  styles.progressTrack,
                  {
                    width: barWidth,
                    height: barHeight,
                    borderRadius: barHeight / 2,
                  },
                ]}
              >
                <Animated.View
                  style={[
                    styles.progressFill,
                    {
                      width: barWidth,
                      height: barHeight,
                      borderRadius: barHeight / 2,
                      transform: [{ translateX: fillTranslateX }],
                    },
                  ]}
                >
                  <Svg width={barWidth} height={barHeight}>
                    <Defs>
                      <LinearGradient
                        id="splashProgress"
                        x1="0"
                        y1="0"
                        x2="1"
                        y2="0"
                      >
                        <Stop offset="0" stopColor="#00C875" />
                        <Stop offset="0.55" stopColor="#26FFAA" />
                        <Stop offset="1" stopColor="#12E08B" />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      width={barWidth}
                      height={barHeight}
                      rx={barHeight / 2}
                      fill="url(#splashProgress)"
                    />
                  </Svg>
                </Animated.View>
              </View>
            </View>
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#00120E',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  centerSlot: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  title: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 0.3,
    paddingHorizontal: 24,
  },
  titlePrimary: {
    color: '#FFFFFF',
  },
  titleAccent: {
    color: '#12C97D',
  },
  subtitle: {
    color: '#E6ECE8',
    fontWeight: '400',
    textAlign: 'center',
    paddingHorizontal: 28,
  },
  progressGlowWrap: {
    shadowColor: '#1FFF9F',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 8,
    elevation: 6,
  },
  progressTrack: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  progressFill: {
    overflow: 'hidden',
  },
});
