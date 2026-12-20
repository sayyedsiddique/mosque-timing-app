import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { RamazanSectionHeader, useRamazanUi } from './RamazanUI';

const features = [
  {
    id: 'ramazanCalendar',
    badge: require('../../assets/ramazan/icon-calendar.png'),
  },
  {
    id: 'ramazanTaraweeh',
    badge: require('../../assets/ramazan/icon-taraweeh.png'),
  },
  {
    id: 'ramazanEid',
    badge: require('../../assets/ramazan/icon-eid.png'),
  },
  {
    id: 'ramazanDuas',
    badge: require('../../assets/ramazan/icon-duas.png'),
  },
  {
    id: 'ramazanReminders',
    badge: require('../../assets/ramazan/icon-reminders.png'),
  },
  {
    id: 'ramazanShareCalendar',
    badge: require('../../assets/ramazan/icon-share.png'),
  },
  {
    id: 'ramazanRoza',
    badge: require('../../assets/ramazan/icon-roza.png'),
  },
  {
    id: 'ramazanQuran',
    badge: require('../../assets/ramazan/icon-quran.png'),
  },
  {
    id: 'ramazanZakat',
    badge: require('../../assets/ramazan/icon-zakat.png'),
  },
] as const;

export type RamazanFeature = (typeof features)[number]['id'];

export function RamazanEssentialItem({
  title,
  badge,
  onPress,
}: {
  title: string;
  badge: ImageSourcePropType;
  onPress: () => void;
}) {
  const { colors, dark } = useRamazanUi();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.tile,
        dark ? s.tileDark : s.tileLight,
        pressed && s.pressed,
      ]}
    >
      {dark && (
        <View pointerEvents="none" style={s.tileBg}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="ramTileGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#0C2C20" />
                <Stop offset="1" stopColor="#04150F" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#ramTileGrad)" />
          </Svg>
        </View>
      )}
      <Image
        source={badge}
        resizeMode="contain"
        style={s.badge}
        accessibilityIgnoresInvertColors
      />
      <Text
        numberOfLines={2}
        adjustsFontSizeToFit
        style={[
          s.title,
          { color: dark ? '#EEF6F1' : colors.text },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function RamazanEssentials({
  onSelect,
}: {
  onSelect: (feature: RamazanFeature) => void;
}) {
  const { t } = useRamazanUi();
  return (
    <>
      <RamazanSectionHeader title={t.ramazanEssentials} ornate />
      {[0, 3, 6].map(start => (
        <View key={start} style={s.row}>
          {features.slice(start, start + 3).map(({ id, badge }) => (
            <RamazanEssentialItem
              key={id}
              title={t[id]}
              badge={badge}
              onPress={() => onSelect(id)}
            />
          ))}
        </View>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 9, marginBottom: 9 },
  tile: {
    flex: 1,
    minHeight: 96,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 6,
    paddingVertical: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  tileDark: {
    backgroundColor: '#051A12',
    borderColor: 'rgba(120, 180, 150, 0.24)',
  },
  tileLight: {
    backgroundColor: '#FFFCF5',
    borderColor: '#E8DEC8',
    shadowColor: '#8B7344',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  tileBg: {
    ...StyleSheet.absoluteFill,
  },
  badge: {
    width: 44,
    height: 44,
  },
  title: {
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 12,
    lineHeight: 15,
  },
  pressed: {
    opacity: 0.78,
  },
});
