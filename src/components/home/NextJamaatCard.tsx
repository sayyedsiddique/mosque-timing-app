import React from 'react';
import {
  Image,
  ImageBackground,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Clock3, MapPin, Megaphone, Users } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useJamaatClock } from '../../hooks/useJamaatClock';
import { useAppTheme } from '../../theme';
import type { Mosque } from '../../types';
import { formatPrayerTime, prayerTimestamp } from '../../utils/nextJamaat';
import {
  formatMosqueDistance,
  type SmartUpcomingJamaat,
} from '../../utils/smartUpcomingJamaat';

const darkBg = require('../../assets/jamaat.jpg');
const lightArch = require('../../assets/jamaat-light-arch.png');
const lightLattice = require('../../assets/jamaat-light-lattice.png');

type Props = {
  next: SmartUpcomingJamaat | null;
  t: (key: string) => string;
  onPress?: (mosque: Mosque) => void;
};

function Countdown({
  target,
  t,
  light,
}: Pick<Props, 't'> & { target: number | null; light: boolean }) {
  const now = useJamaatClock(1000);
  const seconds =
    target === null
      ? 0
      : Math.max(0, Math.ceil((target - now.getTime()) / 1000));
  const values = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ];
  const styles = light ? lightStyles : darkStyles;
  return (
    <View style={styles.timer}>
      {['hours', 'minutes', 'seconds'].map((unit, i) => (
        <React.Fragment key={unit}>
          {i > 0 && <Text style={styles.separator}>:</Text>}
          <View style={styles.unit}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.number}>
              {target === null ? '—' : String(values[i]).padStart(2, '0')}
            </Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.caption}>
              {t(unit)}
            </Text>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

export function NextJamaatCard({ next, t, onPress }: Props) {
  const { mode } = useAppTheme();
  const light = mode === 'light';
  const target =
    next && prayerTimestamp(next.date, next.minutes, next.mosque.timezone);
  const distanceLabel = next ? formatMosqueDistance(next.mosque.distanceKm) : null;
  const mosqueMeta = next
    ? [next.mosque.name, distanceLabel].filter(Boolean).join(' · ')
    : null;
  const handlePress =
    next && onPress ? () => onPress(next.mosque) : undefined;
  const cardAccessibilityLabel = next
    ? `${t('upcomingPrayer')}: ${next.prayer}, ${mosqueMeta}, ${t('jamaat')} ${
        next.time
      }`
    : t('unavailable');

  if (light) {
    const content = (
      <View style={lightWrap.shadow}>
        <View style={lightStyles.card}>
          {/* Seamless warm cream-champagne background gradient */}
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient
                  id="lightCardCreamBg"
                  x1="0"
                  y1="0"
                  x2="1"
                  y2="1"
                >
                  <Stop offset="0" stopColor="#FCF8EC" />
                  <Stop offset="0.55" stopColor="#F7EFDC" />
                  <Stop offset="1" stopColor="#F2E6CB" />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#lightCardCreamBg)" />
            </Svg>
          </View>

          {/* Subtle golden Islamic lattice corners on the left */}
          <Image
            pointerEvents="none"
            source={lightLattice}
            resizeMode="cover"
            style={lightWrap.lattice}
            accessibilityIgnoresInvertColors
          />

          {/* Upper section: clean left text + un-stretched right arch artwork */}
          <View style={lightStyles.upper}>
            <View pointerEvents="none" style={lightWrap.archSlot}>
              <Image
                source={lightArch}
                resizeMode="contain"
                style={lightWrap.archImage}
                accessibilityIgnoresInvertColors
              />
            </View>

            <View style={lightStyles.content}>
              <View style={lightStyles.headingPill}>
                <Clock3 size={15} color="#3B2D12" strokeWidth={2} />
                <Text style={lightStyles.heading}>{t('upcomingPrayer')}</Text>
              </View>
              <Text
                style={lightStyles.prayer}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {next?.prayer ?? t('unavailable')}
              </Text>
              {mosqueMeta ? (
                <View style={lightStyles.mosqueRow}>
                  <MapPin size={12} color="#0E6F49" strokeWidth={2} />
                  <Text
                    style={lightStyles.mosqueMeta}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {mosqueMeta}
                  </Text>
                </View>
              ) : null}
              <Text style={lightStyles.label}>{t('jamaatIn')}</Text>
              <Countdown target={target} t={t} light />
            </View>
          </View>

          {/* Clean footer divider & crisp cream footer strip */}
          <View style={lightStyles.footerWrap}>
            <View style={lightStyles.footerRule} />
            <View style={lightStyles.footer}>
              <View style={lightStyles.slot}>
                <Megaphone size={24} color="#9A650B" strokeWidth={1.9} />
                <View style={lightStyles.details}>
                  <Text style={lightStyles.footerLabel}>{t('azaan')}</Text>
                  <Text
                    style={lightStyles.time}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatPrayerTime(next?.azaan)}
                  </Text>
                </View>
              </View>
              <View style={lightStyles.divider} />
              <View style={[lightStyles.slot, lightStyles.right]}>
                <Users size={24} color="#9A650B" strokeWidth={1.9} />
                <View style={lightStyles.details}>
                  <Text style={lightStyles.footerLabel}>{t('jamaat')}</Text>
                  <Text
                    style={lightStyles.time}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {next?.time ?? '—'}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
    return handlePress ? (
      <Pressable
        testID="next-jamaat-card"
        accessibilityRole="button"
        accessibilityLabel={cardAccessibilityLabel}
        onPress={handlePress}
        style={({ pressed }) => pressed && pressedStyle.pressed}
      >
        {content}
      </Pressable>
    ) : (
      <View testID="next-jamaat-card">{content}</View>
    );
  }

  const darkContent = (
    <ImageBackground source={darkBg} resizeMode="stretch" style={darkStyles.card}>
      <View style={darkStyles.content}>
        <Text style={darkStyles.heading}>{t('upcomingPrayer')}</Text>
        <Text style={darkStyles.prayer} numberOfLines={1} adjustsFontSizeToFit>
          {next?.prayer ?? t('unavailable')}
        </Text>
        {mosqueMeta ? (
          <View style={darkStyles.mosqueRow}>
            <MapPin size={12} color="#00da89" strokeWidth={2} />
            <Text
              style={darkStyles.mosqueMeta}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {mosqueMeta}
            </Text>
          </View>
        ) : null}
        <Text style={darkStyles.label}>{t('jamaatIn')}</Text>
        <Countdown target={target} t={t} light={false} />
      </View>
      <View style={darkStyles.footer}>
        <View style={darkStyles.slot}>
          <Megaphone size={24} color="#ffcf49" strokeWidth={1.9} />
          <View style={darkStyles.details}>
            <Text style={darkStyles.footerLabel}>{t('azaan')}</Text>
            <Text style={darkStyles.time} numberOfLines={1} adjustsFontSizeToFit>
              {formatPrayerTime(next?.azaan)}
            </Text>
          </View>
        </View>
        <View style={darkStyles.divider} />
        <View style={[darkStyles.slot, darkStyles.right]}>
          <Users size={24} color="#ffcf49" strokeWidth={1.9} />
          <View style={darkStyles.details}>
            <Text style={darkStyles.footerLabel}>{t('jamaat')}</Text>
            <Text style={darkStyles.time} numberOfLines={1} adjustsFontSizeToFit>
              {next?.time ?? '—'}
            </Text>
          </View>
        </View>
      </View>
    </ImageBackground>
  );

  return handlePress ? (
    <Pressable
      testID="next-jamaat-card"
      accessibilityRole="button"
      accessibilityLabel={cardAccessibilityLabel}
      onPress={handlePress}
      style={({ pressed }) => pressed && pressedStyle.pressed}
    >
      {darkContent}
    </Pressable>
  ) : (
    <View testID="next-jamaat-card">{darkContent}</View>
  );
}

const pressedStyle = StyleSheet.create({
  pressed: { opacity: 0.9 },
});

const darkDigits = {
  color: '#00da89',
  fontSize: 38,
  lineHeight: 46,
  fontWeight: '700',
} as const;

const lightDigits = {
  color: '#0E6F49',
  fontSize: 30,
  lineHeight: 36,
  fontWeight: '800',
} as const;

const lightWrap = StyleSheet.create({
  shadow: {
    borderRadius: 22,
    shadowColor: '#8B6D2E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 3,
  },
  lattice: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '32%',
    opacity: 0.55,
  },
  archSlot: {
    position: 'absolute',
    right: -2,
    top: 0,
    bottom: 0,
    width: '48%',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  archImage: {
    width: '100%',
    height: '100%',
  },
});

const darkStyles = StyleSheet.create({
  card: {
    backgroundColor: '#04120f',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#216d49',
    overflow: 'hidden',
    paddingHorizontal: '7%',
    paddingVertical: 19,
  },
  content: { width: '71%', maxWidth: 204 },
  heading: {
    color: '#ffe278',
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '500',
  },
  prayer: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontWeight: 'bold',
    fontSize: 34,
    lineHeight: 44,
    color: '#fff',
    marginVertical: 3,
  },
  mosqueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  mosqueMeta: {
    flexShrink: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '600',
    color: '#DCE5DF',
  },
  label: { fontSize: 15, lineHeight: 20, color: '#fff' },
  timer: { flexDirection: 'row', alignItems: 'flex-start' },
  unit: { flex: 1, alignItems: 'center' },
  number: { ...darkDigits, fontVariant: ['tabular-nums'] },
  separator: {
    ...darkDigits,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    width: '11%',
  },
  caption: { fontSize: 12, lineHeight: 17, color: '#fff' },
  footerLabel: { fontSize: 12, lineHeight: 17, color: '#fff' },
  footer: {
    marginTop: 16,
    paddingTop: 13,
    borderTopWidth: 1,
    borderColor: '#253b33',
    flexDirection: 'row',
    alignItems: 'center',
  },
  slot: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingLeft: '2%',
  },
  right: { paddingLeft: '10%' },
  details: { flexShrink: 1 },
  divider: { height: 35, width: 1, backgroundColor: '#203f32' },
  time: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '600',
    color: '#fff',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
});

const lightStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FAF4E3',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D6B972',
    overflow: 'hidden',
  },
  upper: {
    position: 'relative',
    paddingStart: 18,
    paddingEnd: 12,
    paddingTop: 18,
    paddingBottom: 14,
    minHeight: 174,
    justifyContent: 'center',
  },
  content: {
    width: '54%',
    zIndex: 2,
  },
  headingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#F3E3BD',
    borderColor: '#E1C98F',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    marginBottom: 9,
  },
  heading: {
    color: '#2B210E',
    fontSize: 12.5,
    lineHeight: 16,
    fontWeight: '600',
  },
  prayer: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontWeight: '700',
    fontSize: 27,
    lineHeight: 33,
    color: '#092218',
    marginBottom: 4,
  },
  mosqueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  mosqueMeta: {
    flexShrink: 1,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: '#19382C',
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
    color: '#192A22',
    marginBottom: 3,
  },
  timer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 2,
  },
  unit: { flex: 1, alignItems: 'center' },
  number: { ...lightDigits, fontVariant: ['tabular-nums'] },
  separator: {
    ...lightDigits,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    width: '9%',
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '500',
    color: '#2C3430',
    marginTop: 1,
  },
  footerWrap: {
    paddingHorizontal: 18,
    paddingBottom: 15,
    paddingTop: 2,
    zIndex: 2,
  },
  footerRule: {
    height: 1,
    backgroundColor: 'rgba(206, 174, 99, 0.55)',
    marginBottom: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slot: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingLeft: 2,
  },
  right: { paddingLeft: '6%' },
  details: { flexShrink: 1 },
  divider: {
    height: 36,
    width: 1,
    backgroundColor: 'rgba(206, 174, 99, 0.6)',
  },
  footerLabel: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '600',
    color: '#1A2420',
  },
  time: {
    fontSize: 16.5,
    lineHeight: 21,
    fontWeight: '700',
    color: '#0A2118',
    marginTop: 1,
    fontVariant: ['tabular-nums'],
  },
});
