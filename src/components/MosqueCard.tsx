import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Heart, MapPin, ChevronRight } from 'lucide-react-native';
import { Mosque } from '../types';
import { useAppTheme, type Palette } from '../theme';
import { Pill } from './ui';

import { nextJamaat } from '../utils/nextJamaat';

export function MosqueCard({
  mosque,
  now,
  favorite,
  onToggle,
  onPress,
  t,
}: {
  mosque: Mosque;
  now: Date;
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
  const jamaat = nextJamaat(mosque, now);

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
          <Text style={s.jamaatTime}>{jamaat?.time ?? '—'}</Text>
          {jamaat && (
            <Text style={[s.jamaatStatus, s.upcomingStatus]}>
              {jamaat.prayer}
              {jamaat.tomorrow ? ` · ${t('jamaatTomorrow')}` : ''}
            </Text>
          )}
        </View>
      </View>
      <View style={s.bottom}>
        <Text style={s.distance}>{mosque.distanceKm.toFixed(2)} km away</Text>
        {jamaat ? (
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
      borderRadius: dark ? 18 : 20,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 11,
      shadowColor: '#8B7344',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: dark ? 0 : 0.06,
      shadowRadius: 8,
      elevation: dark ? 0 : 1,
    },
    top: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
    pin: {
      width: 40,
      height: 40,
      borderRadius: 13,
      backgroundColor: dark ? colors.softGreen : colors.softWarning,
      borderWidth: dark ? 0 : 1,
      borderColor: dark ? 'transparent' : 'rgba(220, 198, 146, 0.65)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    name: {
      fontFamily: dark ? undefined : Platform.OS === 'ios' ? 'Georgia' : 'serif',
      fontSize: 16,
      fontWeight: dark ? '800' : '700',
      color: colors.text,
    },
    address: { fontSize: 12, color: colors.muted, marginTop: 4 },
    jamaat: { alignItems: 'flex-end', gap: 6, maxWidth: '48%' },
    jamaatTime: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '700',
      textAlign: 'right',
    },
    jamaatStatus: {
      backgroundColor: dark ? '#383838' : colors.subtle,
      borderRadius: 999,
      color: colors.text,
      fontSize: 12,
      fontWeight: '600',
      paddingHorizontal: 8,
      paddingVertical: 3,
      textAlign: 'center',
    },
    upcomingStatus: {
      backgroundColor: dark ? '#25392B' : colors.softGreen,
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
