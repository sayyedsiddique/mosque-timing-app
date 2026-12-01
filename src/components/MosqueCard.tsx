import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Heart, MapPin, ChevronRight } from 'lucide-react-native';
import { Mosque } from '../types';
import { COLORS } from '../theme';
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
  return (
    <Pressable onPress={onPress} style={s.card}>
      <View style={s.top}>
        <View style={s.pin}>
          <MapPin color={COLORS.primary} size={19} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{mosque.name}</Text>
          <Text style={s.address}>{mosque.address}</Text>
        </View>
        <Pressable onPress={onToggle} hitSlop={10}>
          <Heart
            size={20}
            color={COLORS.primary}
            fill={favorite ? COLORS.primary : 'transparent'}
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
        <ChevronRight size={17} color={COLORS.muted} />
      </View>
    </Pressable>
  );
}
const s = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 11,
  },
  top: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  pin: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  address: { fontSize: 11, color: COLORS.muted, marginTop: 4 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 14 },
  distance: { fontSize: 11, color: COLORS.muted, flex: 1 },
});
