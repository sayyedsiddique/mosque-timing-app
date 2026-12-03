import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Heart, MapPin, ChevronRight } from 'lucide-react-native';
import { Mosque } from '../types';
import { useAppTheme, type Palette } from '../theme';
import { Pill } from './ui';
export function MosqueCard({
  mosque,
  favorite,
  onToggle,
  onPress,
  t,
}: {
  mosque: Mosque;
  favorite: boolean;
  onToggle: () => void;
  onPress: () => void;
  t: (k: string) => string;
}) {
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);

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
        <Pressable onPress={onToggle} hitSlop={10}>
          <Heart
            size={20}
            color={colors.primary}
            fill={favorite ? colors.primary : 'transparent'}
          />
        </Pressable>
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
const createStyles = (colors: Palette) =>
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
    bottom: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginTop: 14,
    },
    distance: { fontSize: 12, color: colors.muted, flex: 1 },
  });
