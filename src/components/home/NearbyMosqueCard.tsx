import React from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ChevronRight,
  Clock3,
  Heart,
  Info,
  MapPin,
  Navigation,
  ShieldCheck,
} from 'lucide-react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Mosque } from '../../types';
import { useAppTheme, type Palette } from '../../theme';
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
  const dark = mode === 'dark';
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);
  const jamaat = nextJamaat(mosque, now);

  const status = jamaat
    ? mosque.isVerified
      ? 'verified'
      : 'unverified'
    : 'unavailable';
  const StatusIcon = dark
    ? jamaat
      ? ShieldCheck
      : Info
    : jamaat && mosque.isVerified
    ? ShieldCheck
    : Clock3;
  const tint = dark
    ? jamaat
      ? colors.primary
      : colors.warningText
    : jamaat && mosque.isVerified
    ? '#0C724A'
    : '#5C420E';

  if (!dark) {
    return (
      <Pressable
        style={({ pressed }) => [s.card, pressed && s.pressed]}
        onPress={onPress}
      >
        <View style={s.thumbnail}>
          <Image
            source={require('../../assets/nearby-mosque.jpg')}
            style={s.imageLight}
          />
        </View>
        <View style={s.lightBody}>
          <View style={s.lightTopRow}>
            <View style={s.details}>
              <Text numberOfLines={2} style={s.nameLight}>
                {mosque.name}
              </Text>
              <View style={s.addressRow}>
                <MapPin
                  size={13}
                  color="#13825A"
                  strokeWidth={2}
                  style={s.addressPin}
                />
                <Text numberOfLines={2} style={s.addressLight}>
                  {mosque.address}
                </Text>
              </View>
            </View>
            <View style={s.rightMetaLight}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(favorite ? 'removeFavorite' : 'favorite')}
                hitSlop={9}
                onPress={onToggle}
              >
                <Heart
                  size={20}
                  strokeWidth={1.9}
                  color={favorite ? '#0C7D53' : '#18241F'}
                  fill={favorite ? '#0C7D53' : 'transparent'}
                />
              </Pressable>
              <Text style={s.jamaatTimeLight}>{jamaat?.time ?? '—'}</Text>
              {jamaat && (
                <Text numberOfLines={1} style={s.jamaatPrayerLight}>
                  {jamaat.prayer}
                  {jamaat.tomorrow ? ` · ${t('jamaatTomorrow')}` : ''}
                </Text>
              )}
            </View>
          </View>
          <View style={s.footerLight}>
            <View style={s.distancePillLight}>
              <Navigation size={12} color="#173D2E" strokeWidth={2} />
              <Text style={s.distanceLight}>
                {mosque.distanceKm.toFixed(2)} km
              </Text>
            </View>
            <View
              style={[
                s.statusPillLight,
                jamaat && mosque.isVerified && s.statusVerifiedLight,
              ]}
            >
              <StatusIcon size={13} color={tint} strokeWidth={2} />
              <Text style={[s.labelLight, { color: tint }]}>{t(status)}</Text>
            </View>
            <ChevronRight size={17} color="#1E2824" strokeWidth={2} />
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable style={s.card} onPress={onPress}>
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
      backgroundColor: dark ? '#00100c' : '#FFFEFB',
      borderColor: dark ? '#00654d' : '#E6E1D5',
      borderWidth: 1,
      borderRadius: dark ? 19 : 20,
      paddingHorizontal: dark ? 10 : 12,
      paddingVertical: dark ? 8 : 11,
      marginBottom: dark ? 8 : 12,
      overflow: dark ? 'hidden' : 'visible',
      shadowColor: '#75623A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: dark ? 0 : 0.06,
      shadowRadius: 8,
      elevation: dark ? 0 : 2,
    },
    pressed: { opacity: 0.85 },
    thumbnail: {
      width: dark ? '23%' : 84,
      aspectRatio: 1,
      borderRadius: dark ? 13 : 15,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#002119',
    },
    image: { width: '126%', height: '100%', resizeMode: 'contain' },
    imageLight: { width: '100%', height: '100%', resizeMode: 'cover' },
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
    lightBody: {
      flex: 1,
      marginStart: 12,
      gap: 8,
      justifyContent: 'space-between',
      minHeight: 84,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    lightTopRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    details: {
      flex: 1,
      gap: 4,
    },
    name: {
      color: colors.text,
      fontSize: 15,
      lineHeight: 17,
      fontWeight: '700',
    },
    nameLight: {
      fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
      color: '#0D2018',
      fontSize: 15.5,
      lineHeight: 19,
      fontWeight: '700',
    },
    addressRow: { flexDirection: 'row', gap: 4, alignItems: 'flex-start' },
    addressPin: { marginTop: 1 },
    address: { flex: 1, color: colors.text, fontSize: 11, lineHeight: 14 },
    addressLight: {
      flex: 1,
      color: '#2B3832',
      fontSize: 11.5,
      lineHeight: 15,
    },
    jamaat: {
      alignItems: 'flex-end',
      gap: 4,
      maxWidth: '42%',
    },
    rightMetaLight: {
      alignItems: 'flex-end',
      gap: 4,
      minWidth: 26,
      maxWidth: '38%',
    },
    jamaatTime: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'right',
      fontVariant: ['tabular-nums'],
    },
    jamaatTimeLight: {
      color: '#0E2019',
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
    jamaatPrayerLight: {
      backgroundColor: '#E5F4EB',
      color: '#0C724A',
      borderRadius: 999,
      overflow: 'hidden',
      fontSize: 10,
      fontWeight: '700',
      paddingHorizontal: 7,
      paddingVertical: 2,
      textAlign: 'center',
    },
    footer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 4,
      marginTop: 3,
    },
    footerLight: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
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
    distancePillLight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
      backgroundColor: '#E7F4EC',
    },
    distance: { color: colors.text, fontSize: 11, fontWeight: '600' },
    distanceLight: { color: '#13281F', fontSize: 11.5, fontWeight: '600' },
    status: {
      flexShrink: 1,
      backgroundColor: dark ? '#004329' : colors.softGreen,
    },
    statusPillLight: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 5,
      backgroundColor: '#F8E8C7',
    },
    statusVerifiedLight: {
      backgroundColor: '#E5F4EB',
    },
    warning: { backgroundColor: dark ? '#403000' : colors.softWarning },
    label: { flexShrink: 1, fontSize: 10.5, fontWeight: '600' },
    labelLight: { flexShrink: 1, fontSize: 11, fontWeight: '600' },
  });
