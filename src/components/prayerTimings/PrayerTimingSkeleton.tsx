import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { useAppTheme, type Palette } from '../../theme';

export const PrayerTimingSkeleton = React.memo(
  ({ testID }: { testID?: string }) => {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const reduceMotion = useReduceMotion();
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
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
    return () => animation.stop();
  }, [reduceMotion, shimmer]);

  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 0.88],
  });

  const renderRow = (rowIndex: number) => (
    <View key={rowIndex} style={s.row}>
      {[0, 1, 2].map(colIndex => (
        <View key={colIndex} style={s.card}>
          <Animated.View style={[s.icon, { opacity }]} />
          <Animated.View style={[s.time, { opacity }]} />
          <Animated.View style={[s.arabic, { opacity }]} />
          <Animated.View style={[s.label, { opacity }]} />
        </View>
      ))}
    </View>
  );

  return (
    <View
      testID={testID ?? 'prayer-timing-skeleton'}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading daily prayer timings"
      style={s.grid}
    >
      {renderRow(0)}
      {renderRow(1)}
    </View>
  );
});

const createStyles = (colors: Palette, dark: boolean) => {
  const blockBg = dark ? colors.subtle : colors.border;
  const plateBg = dark ? colors.softGreen : '#DCE8DF';

  return StyleSheet.create({
    grid: {
      gap: 9,
    },
    row: {
      flexDirection: 'row',
      gap: 9,
    },
    card: {
      flex: 1,
      minHeight: 142,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : colors.greenBorder,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 14,
      paddingBottom: 9,
      paddingHorizontal: 8,
    },
    icon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: blockBg,
    },
    time: {
      width: '74%',
      height: 22,
      borderRadius: 6,
      backgroundColor: blockBg,
      marginTop: 6,
    },
    arabic: {
      width: '62%',
      height: 14,
      borderRadius: 5,
      backgroundColor: blockBg,
      marginBottom: 4,
    },
    label: {
      width: '92%',
      height: 26,
      borderRadius: 8,
      backgroundColor: plateBg,
    },
  });
};
