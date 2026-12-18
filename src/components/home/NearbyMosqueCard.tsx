import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Info,
  Navigation,
  ShieldCheck,
  Heart,
  MapPin,
  ChevronRight,
} from 'lucide-react-native';
import { Mosque } from '../../types';
import { useAppTheme, type Palette } from '../../theme';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { nextJamaat } from '../../utils/nextJamaat';

export function NearbyMosqueCard({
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

  const status = jamaat
    ? mosque.isVerified
      ? 'verified'
      : 'unverified'
    : 'unavailable';
  const StatusIcon = jamaat ? ShieldCheck : Info;
  const tint = jamaat ? colors.primary : colors.warningText;
  return (
    <Pressable style={s.card} onPress={onPress}>
      {mode === 'dark' && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id="glow" cx="70%" cy="0%" rx="55%" ry="85%">
                <Stop offset="0" stopColor="#00422e" />
                <Stop offset="1" stopColor="#00120e" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#glow)" />
          </Svg>
        </View>
      )}
      <View style={s.thumbnail}>
        <Image
          source={require('../../assets/nearby-mosque.jpg')}
          style={s.image}
        />
      </View>
      <View style={s.divider} />
      <View style={s.content}>
        <View style={s.topRow}>
          <View style={s.details}>
            <Text numberOfLines={2} style={s.name}>
              {mosque.name}
            </Text>
            <View style={s.addressRow}>
              <MapPin size={12} color={colors.primary} />
              <Text numberOfLines={2} style={s.address}>
                {mosque.address}
              </Text>
            </View>
          </View>
          <View style={s.jamaat}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(favorite ? 'removeFavorite' : 'favorite')}
              hitSlop={9}
              onPress={onToggle}
            >
              <Heart
                size={19}
                color={favorite ? colors.primary : colors.text}
                fill={favorite ? colors.primary : 'transparent'}
              />
            </Pressable>
            <Text style={s.jamaatTime}>{jamaat?.time ?? '—'}</Text>
            {jamaat && (
              <Text numberOfLines={1} style={s.jamaatPrayer}>
                {jamaat.prayer}
                {jamaat.tomorrow ? ` · ${t('jamaatTomorrow')}` : ''}
              </Text>
            )}
          </View>
        </View>
        <View style={s.footer}>
          <View style={s.pill}>
            <Navigation size={12} color={colors.text} />
            <Text style={s.distance}>{mosque.distanceKm.toFixed(2)} km</Text>
          </View>
          <View style={[s.pill, s.status, !jamaat && s.warning]}>
            <StatusIcon size={13} color={tint} />
            <Text style={[s.label, { color: tint }]}>{t(status)}</Text>
          </View>
          <ChevronRight size={15} color={colors.muted} />
        </View>
      </View>
    </Pressable>
  );
}
const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: dark ? '#00100c' : colors.surface,
      borderColor: dark ? '#00654d' : colors.greenBorder,
      borderWidth: 1,
      borderRadius: 19,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginBottom: 8,
      overflow: 'hidden',
    },
    thumbnail: {
      width: '23%',
      aspectRatio: 1,
      borderRadius: 13,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#002119',
    },
    image: { width: '126%', height: '100%', resizeMode: 'contain' },
    divider: {
      width: 1,
      alignSelf: 'stretch',
      marginVertical: 7,
      marginStart: 8,
      marginEnd: '4%',
      backgroundColor: dark ? '#096349' : colors.greenBorder,
    },
    content: {
      flex: 1,
      gap: 6,
      justifyContent: 'space-between',
      minHeight: 84,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    details: {
      flex: 1,
      gap: 5,
    },
    name: {
      color: colors.text,
      fontSize: 15,
      lineHeight: 17,
      fontWeight: '700',
    },
    addressRow: { flexDirection: 'row', gap: 4 },
    address: { flex: 1, color: colors.text, fontSize: 11, lineHeight: 14 },
    jamaat: {
      alignItems: 'flex-end',
      gap: 4,
      maxWidth: '42%',
    },
    jamaatTime: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'right',
      fontVariant: ['tabular-nums'],
    },
    jamaatPrayer: {
      backgroundColor: dark ? '#004329' : colors.softGreen,
      color: colors.primary,
      borderRadius: 999,
      overflow: 'hidden',
      fontSize: 10.5,
      fontWeight: '700',
      paddingHorizontal: 7,
      paddingVertical: 2.5,
      textAlign: 'center',
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 4,
      marginTop: 3,
    },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderRadius: 20,
      paddingHorizontal: 8,
      paddingVertical: 6,
      backgroundColor: dark ? '#003729' : colors.softGreen,
    },
    distance: { color: colors.text, fontSize: 11, fontWeight: '600' },
    status: {
      flexShrink: 1,
      backgroundColor: dark ? '#004329' : colors.softGreen,
    },
    warning: { backgroundColor: dark ? '#403000' : colors.softWarning },
    label: { flexShrink: 1, fontSize: 10.5, fontWeight: '600' },
  });
