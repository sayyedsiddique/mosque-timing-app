import React, { useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Landmark, Maximize, X } from 'lucide-react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Card, SectionTitle } from '../components/ui';
import { formatPrayerTime } from '../utils/nextJamaat';
import { getLocaleTag } from '../i18n/languages';
import { STRINGS } from '../i18n/translations';
import type { RootStackParamList } from '../navigation/types';
import { useApp } from '../store/AppContext';
import { PALETTES, RADIUS, useAppTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'HistoryDetails'>;
export function HistoryDetailsScreen({ route }: Props) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const { settings } = useApp();
  const t = STRINGS[settings.language];
  const { contribution } = route.params;
  const [previewOpen, setPreviewOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const { mosque, prayerSchedule: schedule } = contribution;
  const imageUri = schedule.imageUrl;
  const closePreview = () => setPreviewOpen(false);
  const imageError = () => {
    setImageFailed(true);
    closePreview();
  };
  const date = new Intl.DateTimeFormat(getLocaleTag(settings.language), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(contribution.updatedAt));
  const rows = [
    ...schedule.prayerTimes.map(({ namazName, ...time }) => ({
      label: namazName.charAt(0).toUpperCase() + namazName.slice(1),
      ...time,
    })),
    ...schedule.jummaTimes.map(({ sequence, ...time }, index) => ({
      label:
        schedule.jummaTimes.length > 1
          ? `Jumma ${sequence ?? index + 1}`
          : 'Jumma',
      ...time,
    })),
  ];

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={[styles.identity, !dark && styles.identityLight]}>
          <View
            style={[
              styles.icon,
              {
                backgroundColor: dark ? colors.softGreen : colors.softWarning,
              },
              !dark && styles.iconLightBorder,
            ]}
          >
            <Landmark color={colors.primary} size={20} />
          </View>
          <View style={styles.identityText}>
            <Text
              accessibilityRole="header"
              style={[
                styles.name,
                { color: dark ? colors.text : '#084B31' },
                !dark && styles.nameSerif,
              ]}
            >
              {mosque.name || schedule.mosqueName}
            </Text>
            {!!mosque.address && (
              <Text style={{ color: colors.muted }}>{mosque.address}</Text>
            )}
            <Text style={{ color: colors.muted }}>
              {t.updated} · {date}
            </Text>
          </View>
        </Card>
        <SectionTitle title="Schedule details" />
        <Card>
          {schedule.mosqueName && schedule.mosqueName !== mosque.name && (
            <Text style={{ color: colors.text }}>{schedule.mosqueName}</Text>
          )}
          <Text style={{ color: colors.text }}>
            Effective from {schedule.effectiveFrom}
            {schedule.effectiveUntil ? ` to ${schedule.effectiveUntil}` : ''}
          </Text>
          <Text style={{ color: colors.muted }}>
            {schedule.timezone} · {schedule.source}
          </Text>
          {mosque.latitude != null && mosque.longitude != null && (
            <Text selectable style={{ color: colors.muted }}>
              {mosque.latitude}, {mosque.longitude}
            </Text>
          )}
        </Card>
        {!!imageUri && (
          <>
            <SectionTitle title="Uploaded image" />
            <Card style={styles.imageCard}>
              {imageFailed ? (
                <Text
                  accessibilityRole="alert"
                  style={[styles.imageError, { color: colors.muted }]}
                >
                  Image unavailable
                </Text>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View uploaded image full screen"
                  onPress={() => setPreviewOpen(true)}
                >
                  <Image
                    source={{ uri: imageUri }}
                    style={[
                      styles.thumbnail,
                      { backgroundColor: colors.subtle },
                    ]}
                    resizeMode="contain"
                    onError={imageError}
                  />
                  <View
                    style={[styles.expand, { backgroundColor: colors.surface }]}
                  >
                    <Maximize size={20} color={colors.primary} />
                  </View>
                </Pressable>
              )}
            </Card>
          </>
        )}
        <SectionTitle title={t.dailyPrayerTimings} />
        <Card style={styles.table}>
          <View style={[styles.row, { backgroundColor: colors.subtle }]}>
            {[t.prayerColumn, t.azaan, t.jamaat].map(label => (
              <Text
                key={label}
                accessibilityRole="header"
                style={[styles.cell, styles.bold, { color: colors.text }]}
              >
                {label}
              </Text>
            ))}
          </View>
          {rows.map(row => (
            <View
              key={row.label}
              style={[
                styles.row,
                styles.separator,
                { borderColor: colors.border },
              ]}
            >
              <Text style={[styles.cell, styles.bold, { color: colors.text }]}>
                {row.label}
              </Text>
              <View style={styles.cell}>
                <Text style={{ color: colors.muted }}>
                  {formatPrayerTime(row.azaan)}
                </Text>
                {row.isAzaanEstimated && (
                  <Text style={[styles.note, { color: colors.muted }]}>
                    Estimated
                  </Text>
                )}
              </View>
              <Text
                style={[styles.cell, styles.bold, { color: colors.primary }]}
              >
                {formatPrayerTime(row.jamaat)}
              </Text>
            </View>
          ))}
        </Card>
        {!!schedule.remarks?.trim() && (
          <>
            <SectionTitle title="Remarks" />
            <Card>
              <Text style={{ color: colors.muted }}>{schedule.remarks}</Text>
            </Card>
          </>
        )}
      </ScrollView>
      {previewOpen && imageUri && (
        <Modal
          visible
          onRequestClose={closePreview}
          presentationStyle="fullScreen"
          supportedOrientations={['portrait', 'landscape']}
        >
          <StatusBar barStyle="light-content" />
          <SafeAreaView
            style={[
              styles.preview,
              { backgroundColor: PALETTES.dark.background },
            ]}
            accessibilityViewIsModal
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close image preview"
              onPress={closePreview}
              style={styles.close}
            >
              <X size={24} color={PALETTES.dark.primary} />
            </Pressable>
            <Image
              accessible
              accessibilityLabel="Uploaded prayer timetable"
              source={{ uri: imageUri }}
              style={styles.fullImage}
              resizeMode="contain"
              onError={imageError}
            />
          </SafeAreaView>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },
  identity: { flexDirection: 'row', gap: 12 },
  identityLight: {
    backgroundColor: '#FCF8EE',
    borderColor: '#DEC687',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLightBorder: {
    borderWidth: 1,
    borderColor: 'rgba(220, 198, 146, 0.65)',
  },
  identityText: { flex: 1, gap: 5 },
  name: { fontSize: 21, fontWeight: '800' },
  nameSerif: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontWeight: '700',
  },
  imageCard: { padding: 0, overflow: 'hidden' },
  thumbnail: { width: '100%', aspectRatio: 1.65, maxHeight: 280 },
  imageError: { padding: 16 },
  expand: {
    position: 'absolute',
    bottom: 10,
    end: 10,
    padding: 8,
    borderRadius: RADIUS.md,
  },
  table: { padding: 0, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  separator: { borderTopWidth: 1 },
  cell: { flex: 1 },
  bold: { fontWeight: '700' },
  note: { fontSize: 12, marginTop: 3 },
  preview: { flex: 1 },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
    margin: 8,
  },
  fullImage: { flex: 1, width: '100%' },
});
