import React from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { X } from 'lucide-react-native';
import { STRINGS } from '../../i18n/translations';
import { useApp } from '../../store/AppContext';
import { useAppTheme, RADIUS } from '../../theme';
import { Card, Screen, SectionTitle } from '../ui';

const rosetteIcon = require('../../assets/ramazan/divider-rosette.png');

export function useRamazanUi() {
  const {
    settings: { language },
  } = useApp();
  const { colors, mode } = useAppTheme();
  return { colors, mode, dark: mode === 'dark', language, t: STRINGS[language] };
}

export function RamazanSectionHeader({
  title,
  onViewAll,
  ornate = false,
}: {
  title: string;
  onViewAll?: () => void;
  ornate?: boolean;
}) {
  const { colors, dark, t } = useRamazanUi();
  if (ornate) {
    return (
      <View style={s.ornateHeader}>
        <Image
          source={rosetteIcon}
          resizeMode="contain"
          style={s.rosette}
          accessibilityIgnoresInvertColors
        />
        <Text
          style={[
            s.ornateTitle,
            { color: dark ? '#F5FAF7' : '#084B31' },
          ]}
        >
          {title}
        </Text>
        <View pointerEvents="none" style={s.ruleWrap}>
          <Svg width="100%" height={2}>
            <Defs>
              <LinearGradient id="ramazanRule" x1="0" y1="0" x2="1" y2="0">
                <Stop
                  offset="0"
                  stopColor={dark ? '#D5AF55' : '#C79F42'}
                  stopOpacity={0.9}
                />
                <Stop
                  offset="0.7"
                  stopColor={dark ? '#C59A3E' : '#D9BC73'}
                  stopOpacity={0.45}
                />
                <Stop
                  offset="1"
                  stopColor={dark ? '#C59A3E' : '#D9BC73'}
                  stopOpacity={0}
                />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={1.4} fill="url(#ramazanRule)" />
          </Svg>
        </View>
        {onViewAll && (
          <Pressable accessibilityRole="button" onPress={onViewAll} hitSlop={8}>
            <Text style={[s.bold, { color: dark ? '#F2CE6B' : colors.primary }]}>
              {t.ramazanViewAll}
            </Text>
          </Pressable>
        )}
      </View>
    );
  }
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
  const { colors, dark } = useRamazanUi();
  const progress = Math.max(0, Math.min(100, Math.round(value * 100)));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: progress }}
      style={[
        s.progress,
        {
          backgroundColor: dark
            ? 'rgba(255, 255, 255, 0.16)'
            : colors.inactive,
        },
      ]}
    >
      <View style={[s.progressFill, { width: `${progress}%` }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="ramazanProgGrad" x1="0" y1="0" x2="1" y2="0">
              <Stop
                offset="0"
                stopColor={dark ? '#1AB970' : '#0A5E3E'}
              />
              <Stop
                offset="0.7"
                stopColor={dark ? '#4DF0A2' : '#13825A'}
              />
              <Stop
                offset="1"
                stopColor={dark ? '#A6F9CE' : '#26A573'}
              />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#ramazanProgGrad)" />
        </Svg>
      </View>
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
  ornateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 18,
    marginBottom: 12,
  },
  rosette: {
    width: 24,
    height: 24,
  },
  ornateTitle: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 18.5,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  ruleWrap: {
    flex: 1,
    height: 2,
    justifyContent: 'center',
    marginStart: 4,
  },
  grow: { flex: 1 },
  bold: { fontWeight: '700' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 8,
  },
  progress: {
    height: 8,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
  },
});
