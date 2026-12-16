import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MapPin, MoonStar } from 'lucide-react-native';
import { RADIUS, useAppTheme } from '../../theme';

const tabs = [
  { id: 'nearby', Icon: MapPin },
  { id: 'ramazan', Icon: MoonStar },
] as const;
export type HomeTab = (typeof tabs)[number]['id'];

export function HomeTabSelector({
  value,
  onChange,
  labels,
}: {
  value: HomeTab;
  onChange: (value: HomeTab) => void;
  labels: Record<HomeTab, string>;
}) {
  const { colors, mode } = useAppTheme();
  const [width, setWidth] = useState(0);
  const position = useRef(
    new Animated.Value(value === 'ramazan' ? 1 : 0),
  ).current;
  useEffect(() => {
    const animation = Animated.timing(position, {
      toValue: value === 'ramazan' ? 1 : 0,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [position, value]);
  const segmentWidth = Math.max(0, (width - 10) / 2);
  return (
    <View
      accessibilityRole="tablist"
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[
        s.container,
        { backgroundColor: colors.tab, borderColor: colors.tabBorder },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          s.indicator,
          {
            width: segmentWidth,
            backgroundColor: colors.primary,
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
      />
      {tabs.map(({ id, Icon }) => {
        const selected = id === value;
        const color = selected
          ? mode === 'dark'
            ? colors.background
            : colors.onFilled
          : colors.muted;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(id)}
            style={s.tab}
          >
            <Icon size={16} color={color} />
            <Text style={[s.label, { color }]}>{labels[id]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    padding: 4,
    flexDirection: 'row',
    marginBottom: 12,
  },
  indicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    start: 4,
    borderRadius: RADIUS.pill,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 5,
    paddingVertical: 5,
  },
  label: {
    flexShrink: 1,
    fontWeight: '700',
    fontSize: 13,
    textAlign: 'center',
  },
});
