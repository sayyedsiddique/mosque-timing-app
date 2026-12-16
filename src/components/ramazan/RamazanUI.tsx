import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { STRINGS } from '../../i18n/translations';
import { useApp } from '../../store/AppContext';
import { useAppTheme, RADIUS } from '../../theme';
import { Card, Screen, SectionTitle } from '../ui';

export function useRamazanUi() {
  const {
    settings: { language },
  } = useApp();
  const { colors } = useAppTheme();
  return { colors, language, t: STRINGS[language] };
}

export function RamazanSectionHeader({
  title,
  onViewAll,
}: {
  title: string;
  onViewAll?: () => void;
}) {
  const { colors, t } = useRamazanUi();
  return (
    <View style={s.section}>
      <View style={s.grow}>
        <SectionTitle title={title} />
      </View>
      {onViewAll && (
        <Pressable accessibilityRole="button" onPress={onViewAll} hitSlop={8}>
          <Text style={[s.bold, { color: colors.primary }]}>
            {t.ramazanViewAll}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

export function RamazanEmpty({ text }: { text: string }) {
  const { colors } = useRamazanUi();
  return (
    <Card>
      <Text style={{ color: colors.muted }}>{text}</Text>
    </Card>
  );
}

export function RamazanProgress({ value }: { value: number }) {
  const { colors } = useRamazanUi();
  const progress = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: progress }}
      style={[s.progress, { backgroundColor: colors.inactive }]}
    >
      <View
        style={[
          s.progress,
          { width: `${progress}%`, backgroundColor: colors.primary },
        ]}
      />
    </View>
  );
}

export function RamazanModal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const { colors, t } = useRamazanUi();
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <Screen>
        <View style={s.modalHeader}>
          <View style={s.grow}>
            <SectionTitle title={title} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.ramazanClose}
            onPress={close}
            hitSlop={10}
          >
            <X size={24} color={colors.primary} />
          </Pressable>
        </View>
        {children}
      </Screen>
    </Modal>
  );
}

const s = StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grow: { flex: 1 },
  bold: { fontWeight: '700' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 8,
  },
  progress: { height: 6, borderRadius: RADIUS.pill, overflow: 'hidden' },
});
