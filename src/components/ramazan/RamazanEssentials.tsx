import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Bell,
  BookMarked,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckSquare,
  MoonStar,
  Share2,
  Sunrise,
} from 'lucide-react-native';
import { RADIUS } from '../../theme';
import { RamazanSectionHeader, useRamazanUi } from './RamazanUI';

const features = [
  { id: 'ramazanCalendar', Icon: CalendarDays },
  { id: 'ramazanTaraweeh', Icon: MoonStar },
  { id: 'ramazanEid', Icon: Sunrise },
  { id: 'ramazanDuas', Icon: BookOpen },
  { id: 'ramazanReminders', Icon: Bell },
  { id: 'ramazanShareCalendar', Icon: Share2 },
  { id: 'ramazanRoza', Icon: CheckSquare },
  { id: 'ramazanQuran', Icon: BookMarked },
  { id: 'ramazanZakat', Icon: Calculator },
] as const;

export type RamazanFeature = (typeof features)[number]['id'];

export function RamazanEssentialItem({
  title,
  Icon,
  onPress,
}: {
  title: string;
  Icon: typeof CalendarDays;
  onPress: () => void;
}) {
  const { colors } = useRamazanUi();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.tile,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <View style={[s.icon, { backgroundColor: colors.softGreen }]}>
        <Icon size={20} color={colors.primary} />
      </View>
      <Text style={[s.title, { color: colors.text }]}>{title}</Text>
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
      <RamazanSectionHeader title={t.ramazanEssentials} />
      {[0, 3, 6].map(start => (
        <View key={start} style={s.row}>
          {features.slice(start, start + 3).map(({ id, Icon }) => (
            <RamazanEssentialItem
              key={id}
              title={t[id]}
              Icon={Icon}
              onPress={() => onSelect(id)}
            />
          ))}
        </View>
      ))}
    </>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  tile: {
    flex: 1,
    minHeight: 91,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 5,
  },
  icon: { borderRadius: RADIUS.pill, padding: 7 },
  title: { textAlign: 'center', fontWeight: '700', fontSize: 12 },
});
