import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useApp } from '../../store/AppContext';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import { STRINGS } from '../../i18n/translations';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

const LOADING_ILLUSTRATION = require('../../assets/images/states/loading_lantern.png');

export type LoadingStateProps = {
  title?: string;
  description?: string;
  variant?: 'inline' | 'overlay';
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function LoadingState({
  title,
  description,
  variant = 'inline',
  compact = false,
  style,
  testID,
}: LoadingStateProps) {
  const { colors, mode } = useAppTheme();
  const { settings } = useApp();
  const reduceMotion = useReduceMotion();
  const t = (key: string) => STRINGS[settings.language]?.[key] ?? key;
  const s = React.useMemo(
    () => createStyles(colors, mode === 'dark'),
    [colors, mode],
  );

  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (compact || reduceMotion) {
      pulse.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [compact, reduceMotion, pulse]);

  const scale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.035],
  });
  const glowOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.88, 1],
  });

  const resolvedTitle = title ?? t('stateLoadingTitle');
  const resolvedDescription = description ?? t('stateLoadingDesc');

  if (compact) {
    return (
      <View
        testID={testID}
        accessibilityRole="progressbar"
        accessibilityLabel={resolvedTitle}
        style={[s.compactContainer, style]}
      >
        <ActivityIndicator size="small" color={colors.primary} />
        <Text style={s.compactText}>{resolvedTitle}</Text>
      </View>
    );
  }

  const card = (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={`${resolvedTitle}. ${resolvedDescription}`}
      style={[s.card, variant === 'overlay' && s.overlayCard, style]}
    >
      <Animated.View
        style={[
          s.illustrationFrame,
          { transform: [{ scale }], opacity: glowOpacity },
        ]}
      >
        <Image
          source={LOADING_ILLUSTRATION}
          style={s.illustrationImage}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </Animated.View>
      <View style={s.indicatorWrap}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
      <Text style={s.title}>{resolvedTitle}</Text>
      <Text style={s.description}>{resolvedDescription}</Text>
    </View>
  );

  if (variant === 'overlay') {
    return (
      <View
        accessibilityViewIsModal
        accessibilityLiveRegion="polite"
        onStartShouldSetResponder={() => true}
        style={s.overlayBackdrop}
      >
        {card}
      </View>
    );
  }

  return card;
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    card: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: RADIUS.lg,
      paddingHorizontal: 24,
      paddingVertical: 28,
      marginVertical: 10,
    },
    overlayBackdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: dark ? 'rgba(0,0,0,0.62)' : 'rgba(23,43,37,0.35)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      zIndex: 20,
    },
    overlayCard: {
      width: '100%',
      maxWidth: 320,
      marginVertical: 0,
      elevation: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: dark ? 0.5 : 0.2,
      shadowRadius: 20,
    },
    illustrationFrame: {
      width: 148,
      height: 148,
      borderRadius: 26,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : colors.greenBorder,
      backgroundColor: colors.background,
      marginBottom: 16,
    },
    illustrationImage: {
      width: '100%',
      height: '100%',
    },
    indicatorWrap: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.softGreen,
      borderWidth: 1,
      borderColor: colors.greenBorder,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    title: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
    },
    description: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.muted,
      textAlign: 'center',
      marginTop: 6,
      maxWidth: 260,
    },
    compactContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      paddingVertical: 14,
      paddingHorizontal: 16,
    },
    compactText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.muted,
    },
  });
