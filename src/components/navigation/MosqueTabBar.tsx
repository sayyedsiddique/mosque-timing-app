import React, { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useAnimatedValue,
} from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useLocale } from '@react-navigation/native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useAppTheme } from '../../theme';

const domeImage = require('../../assets/nav-tab-dome.png');

const BAR_HEIGHT = 66;
const BAR_RADIUS = BAR_HEIGHT / 2;
const BAR_H_PADDING = 8;
const DOME_HEIGHT = 76;
const DOME_EXTRA_WIDTH = 14;

export function MosqueTabBar({
  state,
  descriptors,
  navigation,
  reduceMotion,
}: BottomTabBarProps & { reduceMotion: boolean }) {
  const { colors, mode } = useAppTheme();
  const { direction } = useLocale();
  const { bottom, left, right } = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const [innerWidth, setInnerWidth] = useState(0);
  const position = useAnimatedValue(state.index);

  const count = state.routes.length;
  const tabWidth = count > 0 ? innerWidth / count : 0;
  const domeWidth = tabWidth > 0 ? tabWidth + DOME_EXTRA_WIDTH : 0;
  const domeCenterOffset = (tabWidth - domeWidth) / 2;

  useEffect(() => {
    if (reduceMotion) {
      position.setValue(state.index);
      return;
    }
    const animation = Animated.timing(position, {
      toValue: state.index,
      duration: 380,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    });
    const frame = requestAnimationFrame(() => animation.start());
    return () => {
      cancelAnimationFrame(frame);
      animation.stop();
    };
  }, [position, reduceMotion, state.index]);

  const outerBg = mode === 'dark' ? '#000000' : colors.background;
  const activeRouteName = state.routes[state.index]?.name ?? 'Home';
  const statusBarStyle =
    activeRouteName === 'Home' || mode === 'dark'
      ? 'light-content'
      : 'dark-content';

  return (
    <View
      style={[
        s.wrapper,
        {
          backgroundColor: outerBg,
          paddingBottom: Math.max(10, bottom),
          paddingLeft: 14 + left,
          paddingRight: 14 + right,
        },
      ]}
    >
      <StatusBar barStyle={statusBarStyle} />
      {mode === 'dark' && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="tabAreaFade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000000" stopOpacity={1} />
                <Stop offset="0.38" stopColor="#01241B" stopOpacity={0.96} />
                <Stop offset="0.82" stopColor="#011E16" stopOpacity={0.98} />
                <Stop offset="1" stopColor="#000805" stopOpacity={1} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#tabAreaFade)" />
          </Svg>
        </View>
      )}

      <View style={s.pillBar}>
        {/* Clipped interior gradient & bottom golden border glow */}
        <View pointerEvents="none" style={s.pillBackgroundClip}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="pillInterior" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#062B20" />
                <Stop offset="0.55" stopColor="#031D15" />
                <Stop offset="1" stopColor="#021711" />
              </LinearGradient>
              <RadialGradient
                id="bottomGoldGlow"
                cx="50%"
                cy="100%"
                rx="32%"
                ry="55%"
              >
                <Stop offset="0" stopColor="#FFD977" stopOpacity={0.38} />
                <Stop offset="0.6" stopColor="#C89B3C" stopOpacity={0.14} />
                <Stop offset="1" stopColor="#021711" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#pillInterior)" />
            <Rect width="100%" height="100%" fill="url(#bottomGoldGlow)" />
          </Svg>
        </View>

        <View
          onLayout={event => setInnerWidth(event.nativeEvent.layout.width)}
          style={s.tabsRow}
        >
          {innerWidth > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                s.domeSlot,
                {
                  width: domeWidth,
                  start: domeCenterOffset,
                  transform: [
                    {
                      translateX: Animated.multiply(
                        position,
                        direction === 'rtl' ? -tabWidth : tabWidth,
                      ),
                    },
                  ],
                },
              ]}
            >
              <Image
                source={domeImage}
                resizeMode="stretch"
                style={{ width: domeWidth, height: DOME_HEIGHT }}
              />
            </Animated.View>
          )}

          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const tint = focused ? '#FFFFFF' : '#ECF3EE';

            const label =
              typeof options.tabBarLabel === 'string'
                ? options.tabBarLabel
                : typeof options.title === 'string'
                ? options.title
                : route.name;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name, route.params);
              }
            };

            const onLongPress = () => {
              navigation.emit({
                type: 'tabLongPress',
                target: route.key,
              });
            };

            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                style={s.tabButton}
              >
                {options.tabBarIcon?.({
                  focused,
                  color: tint,
                  size: 21,
                })}
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[s.label, focused && s.labelFocused, { color: tint }]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: {
    paddingTop: 14,
    overflow: 'visible',
  },
  pillBar: {
    height: BAR_HEIGHT,
    borderRadius: BAR_RADIUS,
    borderWidth: 1,
    borderColor: 'rgba(205, 168, 82, 0.78)',
    backgroundColor: '#021C14',
    paddingHorizontal: BAR_H_PADDING,
    overflow: 'visible',
  },
  pillBackgroundClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: BAR_RADIUS - 1,
    overflow: 'hidden',
    zIndex: 0,
  },
  tabsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    overflow: 'visible',
    zIndex: 2,
  },
  domeSlot: {
    position: 'absolute',
    bottom: -1,
    height: DOME_HEIGHT,
    alignItems: 'center',
    justifyContent: 'flex-end',
    zIndex: 1,
    overflow: 'visible',
  },
  tabButton: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 2,
    zIndex: 3,
  },
  label: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 11.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  labelFocused: {
    fontWeight: '700',
  },
});
