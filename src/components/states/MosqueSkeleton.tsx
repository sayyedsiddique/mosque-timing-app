import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

export type MosqueSkeletonProps = {
  count?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function MosqueSkeleton({
  count = 3,
  style,
  testID,
}: MosqueSkeletonProps) {
  const { colors, mode } = useAppTheme();
  const reduceMotion = useReduceMotion();
  const s = React.useMemo(
    () => createStyles(colors, mode === 'dark'),
    [colors, mode],
  );

  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion || count <= 0) {
      shimmer.setValue(0.35);
      return;
    }

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    animation.start();

    return () => {
      animation.stop();
    };
  }, [count, reduceMotion, shimmer]);

  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.42, 0.9],
  });

  if (count <= 0) return null;

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading mosques"
      style={style}
    >
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={s.card}>
          <Animated.View style={[s.thumbnail, { opacity }]} />
          <View style={s.divider} />
          <View style={s.content}>
            <View style={s.topRow}>
              <View style={s.details}>
                <Animated.View style={[s.nameLine, { opacity }]} />
                <Animated.View style={[s.addressLine, { opacity }]} />
                <Animated.View style={[s.addressLineShort, { opacity }]} />
              </View>
              <View style={s.jamaat}>
                <Animated.View style={[s.heartPlaceholder, { opacity }]} />
                <Animated.View style={[s.timeLine, { opacity }]} />
                <Animated.View style={[s.prayerPill, { opacity }]} />
              </View>
            </View>
            <View style={s.footer}>
              <Animated.View style={[s.distancePill, { opacity }]} />
              <Animated.View style={[s.statusPill, { opacity }]} />
              <Animated.View style={[s.chevronDot, { opacity }]} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: Palette, dark: boolean) => {
  const blockBg = dark ? colors.subtle : colors.border;
  const softBlockBg = dark ? colors.inactive : colors.border;

  return StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderColor: dark ? colors.border : colors.greenBorder,
      borderWidth: 1,
      borderRadius: 19,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginBottom: 8,
      overflow: 'hidden',
    },
    thumbnail: {
      width: '23%',
      aspectRatio: 1,
      borderRadius: 13,
      backgroundColor: blockBg,
    },
    divider: {
      width: 1,
      alignSelf: 'stretch',
      marginVertical: 7,
      marginStart: 8,
      marginEnd: '4%',
      backgroundColor: colors.border,
    },
    content: {
      flex: 1,
      gap: 6,
      justifyContent: 'space-between',
      minHeight: 84,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    details: {
      flex: 1,
      gap: 6,
    },
    nameLine: {
      height: 15,
      width: '82%',
      borderRadius: 6,
      backgroundColor: softBlockBg,
    },
    addressLine: {
      height: 10,
      width: '94%',
      borderRadius: 5,
      backgroundColor: blockBg,
    },
    addressLineShort: {
      height: 10,
      width: '62%',
      borderRadius: 5,
      backgroundColor: blockBg,
    },
    jamaat: {
      alignItems: 'flex-end',
      gap: 6,
      width: 74,
    },
    heartPlaceholder: {
      width: 19,
      height: 19,
      borderRadius: RADIUS.pill,
      backgroundColor: blockBg,
    },
    timeLine: {
      width: 54,
      height: 12,
      borderRadius: 6,
      backgroundColor: softBlockBg,
    },
    prayerPill: {
      width: 58,
      height: 18,
      borderRadius: RADIUS.pill,
      backgroundColor: dark ? colors.softGreen : colors.subtle,
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
      marginTop: 3,
    },
    distancePill: {
      width: 68,
      height: 24,
      borderRadius: 20,
      backgroundColor: blockBg,
    },
    statusPill: {
      width: 98,
      height: 24,
      borderRadius: 20,
      backgroundColor: dark ? colors.softGreen : colors.subtle,
    },
    chevronDot: {
      width: 14,
      height: 14,
      borderRadius: RADIUS.pill,
      backgroundColor: blockBg,
    },
  });
};
