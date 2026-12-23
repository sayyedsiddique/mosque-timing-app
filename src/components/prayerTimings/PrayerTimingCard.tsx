import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import type { PrayerTimingDisplayItem } from '../../types/prayerTiming.types';
import { useAppTheme, type Palette } from '../../theme';
import {
  DecorativeNameplate,
  IslamicCardDecoration,
  PrayerIcon,
} from './PrayerTimingAssets';

export type PrayerTimingCardProps = {
  item: PrayerTimingDisplayItem;
  active?: boolean;
  testID?: string;
};

export const PrayerTimingCard = React.memo(
  ({ item, active = false, testID }: PrayerTimingCardProps) => {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);

  const accessibilityLabel = `${item.englishName}, ${item.arabicUrduName}, ${
    item.displayTime === '—' ? 'unavailable' : item.displayTime
  }`;

  return (
    <View
      testID={testID ?? `prayer-card-${item.key}`}
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      style={[s.shadowWrap, active && s.glow]}
    >
      <View style={[s.card, active && s.activeCard]}>
        <IslamicCardDecoration active={active} dark={dark} idPrefix={item.key} />

        {/* 1. Prayer-specific icon */}
        <View style={s.iconWrap}>
          <PrayerIcon prayerKey={item.key} dark={dark} size={28} />
        </View>

        {/* 2 & 3. Large bold timing + smaller AM/PM indicator */}
        <View style={s.timeWrap}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            style={s.timeText}
          >
            {item.formattedTime}
          </Text>
          {item.period ? (
            <Text numberOfLines={1} style={s.periodText}>
              {item.period}
            </Text>
          ) : null}
        </View>

        {/* 4. Arabic / Urdu prayer name */}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={s.arabicText}
        >
          {item.arabicUrduName}
        </Text>

        {/* 5. English prayer name inside decorative dark-green nameplate */}
        <View style={s.nameplateWrap}>
          <DecorativeNameplate dark={dark} idPrefix={item.key} />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={s.englishName}
          >
            {item.englishName}
          </Text>
        </View>
      </View>
    </View>
  );
});

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    shadowWrap: {
      flex: 1,
      borderRadius: 14,
      shadowColor: dark ? '#000000' : '#544933',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: dark ? 0.35 : 0.08,
      shadowRadius: 7,
      elevation: 2,
    },
    glow: {
      shadowColor: dark ? '#FFCE57' : '#007653',
      shadowOpacity: dark ? 0.38 : 0.23,
      shadowOffset: { width: 0, height: 0 },
      shadowRadius: 6,
      elevation: 5,
    },
    activeCard: {
      borderColor: dark ? '#FFD567' : '#B98720',
      borderWidth: 1.5,
    },
    card: {
      flex: 1,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: dark ? '#00654D' : '#E4D5B2',
      backgroundColor: dark ? '#00100C' : colors.surface,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 11,
      paddingBottom: 9,
      paddingHorizontal: 6,
      minHeight: 142,
    },
    iconWrap: {
      height: 30,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2,
    },
    timeWrap: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: 2,
      marginTop: 6,
      width: '100%',
      paddingHorizontal: 2,
      zIndex: 2,
    },
    timeText: {
      fontSize: 21,
      lineHeight: 25,
      fontWeight: '800',
      color: dark ? '#F7F5EE' : '#07452C',
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.3,
      flexShrink: 1,
    },
    periodText: {
      fontSize: 10,
      lineHeight: 12,
      fontWeight: '700',
      color: dark ? '#E2C374' : '#185A3F',
      letterSpacing: 0.2,
    },
    arabicText: {
      fontSize: Platform.OS === 'android' ? 13.5 : 14,
      lineHeight: 23,
      fontWeight: '600',
      color: dark ? '#DCE3DE' : '#1F362B',
      textAlign: 'center',
      writingDirection: 'rtl',
      marginTop: 2,
      marginBottom: 7,
      paddingHorizontal: 2,
      width: '100%',
      zIndex: 2,
    },
    nameplateWrap: {
      width: '96%',
      height: 23,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 8,
      position: 'relative',
      zIndex: 2,
    },
    englishName: {
      fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
      fontSize: 11,
      lineHeight: 14,
      fontWeight: '700',
      color: dark ? '#F7F5EE' : '#FFFFFF',
      textAlign: 'center',
      letterSpacing: 0.1,
    },
  });
