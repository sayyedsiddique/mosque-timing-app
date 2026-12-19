import React, { useCallback, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

export type OnboardingButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  reduceMotion?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function OnboardingButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  reduceMotion = false,
  style,
  testID,
}: OnboardingButtonProps) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);
  const scale = useRef(new Animated.Value(1)).current;
  const isDisabled = disabled || loading;

  const animateTo = useCallback(
    (toValue: number) => {
      if (reduceMotion) {
        scale.setValue(1);
        return;
      }
      Animated.spring(scale, {
        toValue,
        friction: 7,
        tension: 120,
        useNativeDriver: true,
      }).start();
    },
    [reduceMotion, scale],
  );

  const ArrowIcon = I18nManager.isRTL ? ArrowLeft : ArrowRight;

  return (
    <Animated.View style={[s.outer, { transform: [{ scale }] }, style]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={() => animateTo(0.97)}
        onPressOut={() => animateTo(1)}
        style={[s.button, isDisabled && s.disabled]}
      >
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient
                id="onboardingBtnGrad"
                x1="0"
                y1="0"
                x2="1"
                y2="0"
              >
                <Stop
                  offset="0"
                  stopColor={dark ? '#014A34' : colors.primaryDark}
                />
                <Stop
                  offset="0.5"
                  stopColor={dark ? '#007E56' : colors.primary}
                />
                <Stop
                  offset="1"
                  stopColor={dark ? '#014A34' : colors.primaryDark}
                />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#onboardingBtnGrad)" />
          </Svg>
        </View>
        {loading ? (
          <ActivityIndicator size="small" color={colors.onFilled} />
        ) : (
          <View style={s.content}>
            <Text style={s.label}>{label}</Text>
            <ArrowIcon size={20} color={colors.onFilled} strokeWidth={2.2} />
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    outer: {
      width: '100%',
      shadowColor: dark ? colors.primary : '#000',
      shadowOffset: { width: 0, height: dark ? 2 : 6 },
      shadowOpacity: dark ? 0.16 : 0.14,
      shadowRadius: 12,
      elevation: 4,
    },
    button: {
      width: '100%',
      minHeight: 54,
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : colors.greenBorder,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
      backgroundColor: colors.filled,
    },
    disabled: {
      opacity: 0.65,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    label: {
      color: colors.onFilled,
      fontSize: 16.5,
      fontWeight: '700',
      letterSpacing: 0.2,
    },
  });
