import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { RADIUS, useAppTheme } from '../../theme';

export type PaginationDotsProps = {
  count: number;
  activeIndex: number;
  reduceMotion?: boolean;
  accessibilityLabel?: string;
};

function Dot({
  active,
  reduceMotion,
}: {
  active: boolean;
  reduceMotion: boolean;
}) {
  const { colors } = useAppTheme();
  const anim = useRef(new Animated.Value(active ? 1 : 0)).current;

  useEffect(() => {
    if (reduceMotion) {
      anim.setValue(active ? 1 : 0);
      return;
    }
    const transition = Animated.timing(anim, {
      toValue: active ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    });
    transition.start();
    return () => {
      transition.stop();
    };
  }, [active, anim, reduceMotion]);

  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.9, 1.2],
  });
  const opacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          backgroundColor: active ? colors.primary : colors.inactive,
          opacity,
          transform: [{ scale }],
        },
      ]}
    />
  );
}

export function PaginationDots({
  count,
  activeIndex,
  reduceMotion = false,
  accessibilityLabel,
}: PaginationDotsProps) {
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      style={styles.row}
    >
      {Array.from({ length: count }).map((_, index) => (
        <Dot
          key={index}
          active={index === activeIndex}
          reduceMotion={reduceMotion}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: RADIUS.pill,
  },
});
