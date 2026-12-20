import React, { memo } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Timer } from 'lucide-react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { type RamazanCalendarData, type RamazanDay } from '../../types/ramazan';
import { formatRamazanTime } from '../../utils/ramazanUtils';
import { useRamazanCountdown } from '../../hooks/useRamazanCountdown';
import { RamazanProgress, useRamazanUi } from './RamazanUI';

const heroArtwork = require('../../assets/ramazan/hero.png');
const patternBg = require('../../assets/ramazan/pattern-bg.png');
const lanternIcon = require('../../assets/ramazan/lantern-icon.png');
const sehriIcon = require('../../assets/ramazan/sehri-icon.png');
const iftarIcon = require('../../assets/ramazan/iftar-icon.png');

const noDays: RamazanDay[] = [];

function DayPlaque({ label, dark }: { label: string; dark: boolean }) {
  return (
    <View style={plaqueStyles.wrap}>
      <View pointerEvents="none" style={plaqueStyles.bgClip}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="dayPlaqueFill" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={dark ? '#063B27' : '#0A5E3E'} />
              <Stop offset="0.5" stopColor={dark ? '#0D6242' : '#0F744C'} />
              <Stop offset="1" stopColor={dark ? '#042E1F' : '#06442C'} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#dayPlaqueFill)" />
        </Svg>
      </View>
      <Text numberOfLines={1} style={plaqueStyles.text}>
        {label}
      </Text>
    </View>
  );
}

const plaqueStyles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    minHeight: 28,
    borderRadius: 999,
    borderWidth: 1.2,
    borderColor: '#D7B257',
    backgroundColor: '#07442E',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  bgClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    overflow: 'hidden',
  },
  text: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    color: '#F5DA82',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

export const RamazanCountdown = memo(function Countdown({
  days,
}: {
  days: RamazanDay[];
}) {
  const event = useRamazanCountdown(days);
  const { colors, dark, t } = useRamazanUi();
  return event ? (
    <View style={s.countdown}>
      <View style={s.countdownLabelRow}>
        <Timer
          size={15}
          color={dark ? '#D5E4DC' : '#0B5D3C'}
          strokeWidth={2}
        />
        <Text
          style={[
            s.countdownLabel,
            { color: dark ? '#D8E5DE' : colors.muted },
          ]}
        >
          {event.kind === 'sehri' ? t.ramazanUntilSehri : t.ramazanUntilIftar}
        </Text>
      </View>
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[
          s.digits,
          { color: dark ? '#64F2AC' : '#0B6340' },
        ]}
      >
        {event.formatted}
      </Text>
      <RamazanProgress value={event.progress} />
    </View>
  ) : (
    <Text style={{ color: dark ? '#C8D6CE' : colors.muted }}>
      {t.ramazanNoCountdown}
    </Text>
  );
});

export function RamazanTimingCard({
  calendar,
  today,
}: {
  calendar: RamazanCalendarData | null;
  today: string;
}) {
  const { colors, dark, language, t } = useRamazanUi();
  const timeZone = calendar?.timeZone ?? 'UTC';
  const day = calendar?.days.find(row => row.date === today);

  return (
    <View style={s.container}>
      {/* Top hero mosque + gold arch + twin hanging lanterns */}
      <View style={s.heroWrap}>
        <Image
          source={heroArtwork}
          resizeMode="contain"
          style={s.heroImage}
          accessibilityIgnoresInvertColors
        />
      </View>

      {/* Main ornate timing card */}
      <View
        style={[
          s.card,
          dark ? s.cardDark : s.cardLight,
        ]}
      >
        {dark ? (
          <View pointerEvents="none" style={s.cardBgClip}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="ramazanCardGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#072D1F" />
                  <Stop offset="0.55" stopColor="#031D14" />
                  <Stop offset="1" stopColor="#02150E" />
                </LinearGradient>
                <RadialGradient
                  id="ramazanTopSheen"
                  cx="50%"
                  cy="0%"
                  rx="60%"
                  ry="55%"
                >
                  <Stop offset="0" stopColor="#1A7D56" stopOpacity={0.34} />
                  <Stop offset="1" stopColor="#02150E" stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#ramazanCardGrad)" />
              <Rect width="100%" height="100%" fill="url(#ramazanTopSheen)" />
            </Svg>
            <Image
              source={patternBg}
              resizeMode="cover"
              style={s.cardPattern}
              accessibilityIgnoresInvertColors
            />
          </View>
        ) : (
          <View pointerEvents="none" style={s.cardBgClip}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient
                  id="ramazanCardGradLight"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <Stop offset="0" stopColor="#FCF8EE" />
                  <Stop offset="1" stopColor="#F5ECD7" />
                </LinearGradient>
              </Defs>
              <Rect
                width="100%"
                height="100%"
                fill="url(#ramazanCardGradLight)"
              />
            </Svg>
          </View>
        )}

        <View style={s.header}>
          <View style={s.titleGroup}>
            <Image
              source={lanternIcon}
              resizeMode="contain"
              style={s.lantern}
              accessibilityIgnoresInvertColors
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                s.heading,
                { color: dark ? '#F5FAF7' : '#084B31' },
              ]}
            >
              {t.ramazanMubarak}
            </Text>
          </View>
          {day && (
            <DayPlaque
              dark={dark}
              label={t.ramazanDay.replace(
                '{day}',
                new Intl.NumberFormat(language).format(day.day),
              )}
            />
          )}
        </View>

        <View style={s.row}>
          {(
            [
              { key: 'sehri', label: t.ramazanSehri, icon: sehriIcon },
              { key: 'iftar', label: t.ramazanIftar, icon: iftarIcon },
            ] as const
          ).map(({ key, label, icon }) => (
            <View
              key={key}
              style={[
                s.timeBox,
                dark ? s.timeBoxDark : s.timeBoxLight,
              ]}
            >
              <Image
                source={icon}
                resizeMode="contain"
                style={s.timeIcon}
                accessibilityIgnoresInvertColors
              />
              <View style={s.timeCopy}>
                <Text
                  numberOfLines={1}
                  style={[
                    s.timeLabel,
                    { color: dark ? '#CBD8D1' : colors.muted },
                  ]}
                >
                  {label}
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    s.value,
                    { color: dark ? '#FFFFFF' : '#0A2218' },
                  ]}
                >
                  {formatRamazanTime(day?.[key], language, timeZone)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {!day && (
          <Text style={[s.noTiming, { color: dark ? '#C8D6CE' : colors.muted }]}>
            {t.ramazanNoTiming}
          </Text>
        )}

        <RamazanCountdown days={calendar?.days ?? noDays} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    marginTop: 2,
  },
  heroWrap: {
    width: '100%',
    aspectRatio: 1126 / 396,
    marginBottom: -14,
    alignItems: 'center',
    justifyContent: 'flex-end',
    zIndex: 0,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  card: {
    borderRadius: 22,
    borderWidth: 1.2,
    paddingHorizontal: 15,
    paddingTop: 15,
    paddingBottom: 16,
    gap: 12,
    position: 'relative',
    zIndex: 1,
    overflow: 'hidden',
  },
  cardDark: {
    backgroundColor: '#041C14',
    borderColor: 'rgba(218, 178, 86, 0.78)',
    shadowColor: '#D4AF5A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 4,
  },
  cardLight: {
    backgroundColor: '#FAF4E6',
    borderColor: '#D5B567',
    shadowColor: '#8B7344',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2,
  },
  cardBgClip: {
    ...StyleSheet.absoluteFill,
    borderRadius: 21,
    overflow: 'hidden',
  },
  cardPattern: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: 110,
    opacity: 0.22,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  titleGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  lantern: {
    width: 22,
    height: 28,
  },
  heading: {
    flexShrink: 1,
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  timeBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  timeBoxDark: {
    backgroundColor: 'rgba(3, 22, 16, 0.72)',
    borderColor: 'rgba(130, 180, 155, 0.24)',
  },
  timeBoxLight: {
    backgroundColor: '#FFFCF5',
    borderColor: '#E8DEC8',
  },
  timeIcon: {
    width: 26,
    height: 26,
  },
  timeCopy: {
    flex: 1,
    minWidth: 0,
  },
  timeLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  value: {
    fontWeight: '700',
    fontSize: 18.5,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  noTiming: {
    fontSize: 12.5,
  },
  countdown: {
    gap: 7,
    marginTop: 2,
  },
  countdownLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countdownLabel: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  digits: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: 1,
  },
});
