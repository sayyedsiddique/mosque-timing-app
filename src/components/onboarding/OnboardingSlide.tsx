import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Clock } from 'lucide-react-native';
import type { OnboardingSlideItem } from '../../constants/onboardingData';
import { RADIUS, useAppTheme, type Palette } from '../../theme';

export type OnboardingSlideProps = {
  item: OnboardingSlideItem;
  width: number;
  height: number;
  isActive: boolean;
  reduceMotion?: boolean;
  t: (key: string) => string;
};

export function OnboardingSlide({
  item,
  width,
  height,
  isActive,
  reduceMotion = false,
  t,
}: OnboardingSlideProps) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);
  const fade = useRef(new Animated.Value(reduceMotion ? 1 : 0.85)).current;

  useEffect(() => {
    if (!isActive || reduceMotion) {
      fade.setValue(1);
      return;
    }
    fade.setValue(0.7);
    const anim = Animated.timing(fade, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [isActive, reduceMotion, fade]);

  const illustrationSize = Math.min(
    Math.max(width - 48, 210),
    Math.max(height * 0.42, 220),
    360,
  );

  const title = t(item.titleKey);
  const subtitle = item.subtitleKey ? t(item.subtitleKey) : undefined;
  const description = t(item.descriptionKey);

  return (
    <View style={[s.slide, { width }]}>
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scrollContent}
      >
        <Animated.View
          style={[
            s.illustrationWrap,
            {
              width: illustrationSize,
              height: illustrationSize,
              opacity: fade,
            },
          ]}
        >
          <Image
            source={item.image}
            resizeMode="contain"
            style={s.illustration}
            accessibilityLabel={t(item.accessibilityImageKey)}
            accessibilityIgnoresInvertColors
          />
        </Animated.View>

        {subtitle && item.badgeStyle === 'clock' && (
          <View style={s.clockBadge}>
            <Clock size={18} color={colors.warning} strokeWidth={2} />
            <View style={s.badgeDivider} />
            <Text style={s.clockBadgeText}>{subtitle}</Text>
          </View>
        )}

        <Text accessibilityRole="header" style={s.title}>
          {title}
        </Text>

        {subtitle && item.badgeStyle === 'ornate' && (
          <View style={s.ornateRow}>
            <View style={s.ornateLine} />
            <View style={s.ornatePill}>
              <Text style={s.ornateText}>{subtitle}</Text>
            </View>
            <View style={s.ornateLine} />
          </View>
        )}

        <Text style={s.description}>{description}</Text>
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    slide: {
      flex: 1,
      paddingHorizontal: 24,
    },
    scrollContent: {
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingBottom: 16,
      paddingTop: 8,
    },
    illustrationWrap: {
      borderRadius: 32,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 22,
      backgroundColor: dark ? 'transparent' : colors.background,
      borderWidth: dark ? 0 : 1,
      borderColor: dark ? 'transparent' : colors.warningBorder,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: dark ? 0 : 0.14,
      shadowRadius: 16,
      elevation: dark ? 0 : 5,
    },
    illustration: {
      width: '100%',
      height: '100%',
    },
    clockBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: RADIUS.pill,
      backgroundColor: dark ? colors.softGreen : colors.surface,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 18,
    },
    badgeDivider: {
      width: 1,
      height: 16,
      backgroundColor: colors.warningBorder,
    },
    clockBadgeText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.text,
      letterSpacing: 0.15,
    },
    title: {
      fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
      fontSize: 30,
      lineHeight: 36,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
      letterSpacing: 0.2,
    },
    ornateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      marginTop: 12,
      width: '100%',
      maxWidth: 300,
    },
    ornateLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.warningBorder,
      opacity: dark ? 0.85 : 0.9,
    },
    ornatePill: {
      paddingHorizontal: 18,
      paddingVertical: 6,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      backgroundColor: dark ? colors.softGreen : colors.softWarning,
    },
    ornateText: {
      fontSize: 14,
      fontWeight: '700',
      color: dark ? colors.text : colors.warningText,
      textAlign: 'center',
    },
    description: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.muted,
      textAlign: 'center',
      marginTop: 14,
      maxWidth: 320,
      paddingHorizontal: 4,
    },
  });
