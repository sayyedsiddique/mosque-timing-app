import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Heart, MapPin, ChevronRight } from 'lucide-react-native';
import { Mosque } from '../types';
import { useAppTheme, type Palette } from '../theme';
import { Pill } from './ui';

const PREVIEW_JAMAAT_TIMES = [
  { time: '04:30 PM', upcoming: false },
  { time: '05:10 PM', upcoming: true },
  { time: '05:15 PM', upcoming: true },
];

export function MosqueCard({
  mosque,
  index,
  favorite,
  onToggle,
  onPress,
  t,
}: {
  mosque: Mosque;
  index: number;
  favorite: boolean;
  onToggle: () => void;
  onPress: () => void;
  t: (k: string) => string;
}) {
  const { colors, mode } = useAppTheme();
  const s = React.useMemo(
    () => createStyles(colors, mode === 'dark'),
    [colors, mode],
  );
  const jamaat = PREVIEW_JAMAAT_TIMES[index % PREVIEW_JAMAAT_TIMES.length];

  return (
    <Pressable onPress={onPress} style={s.card}>
      <View style={s.top}>
        <View style={s.pin}>
          <MapPin color={colors.primary} size={19} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{mosque.name}</Text>
          <Text style={s.address}>{mosque.address}</Text>
        </View>
        <View style={s.jamaat}>
          <Pressable onPress={onToggle} hitSlop={10}>
            <Heart
              size={20}
              color={colors.primary}
              fill={favorite ? colors.primary : 'transparent'}
            />
          </Pressable>
          <Text style={s.jamaatTime}>{jamaat.time}</Text>
          <Text style={[s.jamaatStatus, jamaat.upcoming && s.upcomingStatus]}>
            {jamaat.upcoming ? 'Upcoming' : 'Passed'}
          </Text>
        </View>
      </View>
      <View style={s.bottom}>
        <Text style={s.distance}>{mosque.distanceKm.toFixed(2)} km away</Text>
        {mosque.timingAvailable ? (
          <Pill
            label={mosque.isVerified ? t('verified') : t('unverified')}
            verified={mosque.isVerified}
          />
        ) : (
          <Pill label={t('unavailable')} verified={false} />
        )}
        <ChevronRight size={17} color={colors.muted} />
      </View>
    </Pressable>
  );
}
const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      padding: 15,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 11,
    },
    top: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
    pin: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: colors.softGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: { fontSize: 16, fontWeight: '800', color: colors.text },
    address: { fontSize: 12, color: colors.muted, marginTop: 4 },
    jamaat: { alignItems: 'flex-end', gap: 6, maxWidth: '48%' },
    jamaatTime: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '700',
      textAlign: 'right',
    },
    jamaatStatus: {
      backgroundColor: dark ? '#383838' : '#ECECEC',
      borderRadius: 999,
      color: colors.text,
      fontSize: 12,
      fontWeight: '600',
      paddingHorizontal: 8,
      paddingVertical: 3,
      textAlign: 'center',
    },
    upcomingStatus: {
      backgroundColor: dark ? '#25392B' : '#E7F4EE',
      color: dark ? '#00C75A' : colors.primary,
    },
    bottom: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginTop: 14,
    },
    distance: { fontSize: 12, color: colors.muted, flex: 1 },
  });
