import React from 'react';
import {
  ImageBackground,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Megaphone, Users } from 'lucide-react-native';
import { useJamaatClock } from '../../hooks/useJamaatClock';
import {
  formatPrayerTime,
  prayerTimestamp,
  type nearestJamaat,
} from '../../utils/nextJamaat';

type Props = {
  next: ReturnType<typeof nearestJamaat>;
  t: (key: string) => string;
};

function Countdown({
  target,
  t,
}: Pick<Props, 't'> & { target: number | null }) {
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
  return (
    <View style={s.timer}>
      {['hours', 'minutes', 'seconds'].map((unit, i) => (
        <React.Fragment key={unit}>
          {i > 0 && <Text style={s.separator}>:</Text>}
          <View style={s.unit}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.number}>
              {target === null ? '—' : String(values[i]).padStart(2, '0')}
            </Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={s.caption}>
              {t(unit)}
            </Text>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

export function NextJamaatCard({ next, t }: Props) {
  const target =
    next && prayerTimestamp(next.date, next.minutes, next.mosque.timezone);
  return (
    <ImageBackground
      source={require('../../assets/jamaat.jpg')}
      resizeMode="stretch"
      style={s.card}
    >
      <View style={s.content}>
        <Text style={s.heading}>{t('upcomingPrayer')}</Text>
        <Text style={s.prayer} numberOfLines={1} adjustsFontSizeToFit>
          {next?.prayer ?? t('unavailable')}
        </Text>
        <Text style={s.label}>{t('jamaatIn')}</Text>
        <Countdown target={target} t={t} />
      </View>
      <View style={s.footer}>
        <View style={s.slot}>
          <Megaphone size={24} color="#ffcf49" />
          <View style={s.details}>
            <Text style={s.caption}>{t('azaan')}</Text>
            <Text style={s.time} numberOfLines={1} adjustsFontSizeToFit>
              {formatPrayerTime(next?.azaan)}
            </Text>
          </View>
        </View>
        <View style={s.divider} />
        <View style={[s.slot, s.right]}>
          <Users size={24} color="#ffcf49" />
          <View style={s.details}>
            <Text style={s.caption}>{t('jamaat')}</Text>
            <Text style={s.time} numberOfLines={1} adjustsFontSizeToFit>
              {next?.time ?? '—'}
            </Text>
          </View>
        </View>
      </View>
    </ImageBackground>
  );
}

const digits = {
  color: '#00da89',
  fontSize: 38,
  lineHeight: 46,
  fontWeight: '700',
} as const;
const s = StyleSheet.create({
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
  label: { fontSize: 15, lineHeight: 20, color: '#fff' },
  timer: { flexDirection: 'row', alignItems: 'flex-start' },
  unit: { flex: 1, alignItems: 'center' },
  number: { ...digits, fontVariant: ['tabular-nums'] },
  separator: {
    ...digits,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
    width: '11%',
  },
  caption: { fontSize: 12, lineHeight: 17, color: '#fff' },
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
