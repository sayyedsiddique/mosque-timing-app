import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  I18nManager,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MapPin, MoonStar } from 'lucide-react-native';
import { useAppTheme } from '../../theme';

const tabs = [
  { id: 'nearby', Icon: MapPin },
  { id: 'ramazan', Icon: MoonStar },
] as const;
export type HomeTab = (typeof tabs)[number]['id'];

const TRACK_HEIGHT = 50;
// Cropped inactive track cap ratio: 150 / 283
const CAP_WIDTH = Math.round(TRACK_HEIGHT * (150 / 283));
// Cropped active pill (973x402) has 20px H and 60px V glow padding around 933x282 solid pill
const ACTIVE_GLOW_V = TRACK_HEIGHT * (60 / 282);
const ACTIVE_GLOW_H = 4;

const trackLeft = require('../../assets/tab-pill-track-left.png');
const trackMid = require('../../assets/tab-pill-track-mid.png');
const trackRight = require('../../assets/tab-pill-track-right.png');
const activePill = require('../../assets/tab-pill-active.png');

export function HomeTabSelector({
  value,
  onChange,
  labels,
}: {
  value: HomeTab;
  onChange: (value: HomeTab) => void;
  labels: Record<HomeTab, string>;
}) {
  const { mode } = useAppTheme();
  const light = mode === 'light';
  const [width, setWidth] = useState(0);
  const position = useRef(
    new Animated.Value(value === 'ramazan' ? 1 : 0),
  ).current;

  useEffect(() => {
    const animation = Animated.timing(position, {
      toValue: value === 'ramazan' ? 1 : 0,
      duration: 380,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    });
    const frame = requestAnimationFrame(() => animation.start());
    return () => {
      cancelAnimationFrame(frame);
      animation.stop();
    };
  }, [position, value]);

  const segmentWidth = width / 2;

  return (
    <View
      accessibilityRole="tablist"
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[s.container, light && s.containerLight]}
    >
      {/* 3-slice dark emerald track so semicircular ends never distort at any width */}
      {!light && (
        <View pointerEvents="none" style={s.track}>
          <Image source={trackLeft} resizeMode="stretch" style={s.cap} />
          <Image source={trackMid} resizeMode="stretch" style={s.mid} />
          <Image source={trackRight} resizeMode="stretch" style={s.cap} />
        </View>
      )}

      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            light ? s.indicatorLight : s.indicator,
            {
              width: light ? segmentWidth - 6 : segmentWidth,
              transform: [
                {
                  translateX: Animated.multiply(
                    position,
                    I18nManager.isRTL ? -segmentWidth : segmentWidth,
                  ),
                },
              ],
            },
          ]}
        >
          {!light && (
            <Image
              source={activePill}
              resizeMode="stretch"
              style={[
                s.activeImage,
                {
                  width: segmentWidth + ACTIVE_GLOW_H * 2,
                  height: TRACK_HEIGHT + ACTIVE_GLOW_V * 2,
                },
              ]}
            />
          )}
        </Animated.View>
      )}

      {tabs.map(({ id, Icon }) => {
        const selected = id === value;
        const color = light
          ? selected
            ? '#FFFFFF'
            : '#1A3429'
          : selected
          ? '#FFFFFF'
          : '#E2ECE6';
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(id)}
            style={s.tab}
          >
            <Icon
              size={17}
              color={color}
              strokeWidth={1.9}
              fill={id === 'ramazan' ? color : 'transparent'}
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[s.label, selected && s.labelActive, { color }]}
            >
              {labels[id]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    height: TRACK_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  containerLight: {
    backgroundColor: '#F1ECDF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#DCD2BA',
    padding: 3,
  },
  indicatorLight: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    start: 3,
    borderRadius: 999,
    backgroundColor: '#0A5E3E',
    borderWidth: 1,
    borderColor: '#CEAE63',
    zIndex: 2,
  },
  track: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  cap: {
    width: CAP_WIDTH,
    height: TRACK_HEIGHT,
    zIndex: 1,
  },
  mid: {
    flex: 1,
    height: TRACK_HEIGHT,
    marginHorizontal: -1,
  },
  indicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    start: 0,
    zIndex: 2,
    overflow: 'visible',
  },
  activeImage: {
    position: 'absolute',
    top: -ACTIVE_GLOW_V,
    left: -ACTIVE_GLOW_H,
  },
  tab: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
    zIndex: 3,
  },
  label: {
    flexShrink: 1,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontWeight: '500',
    fontSize: 13.5,
    textAlign: 'center',
  },
  labelActive: {
    fontWeight: '700',
  },
});
