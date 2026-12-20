import React from 'react';
import {
  Alert,
  Clipboard,
  Linking,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { RamazanDua } from '../../types/ramazan';
import { Button, Card } from '../ui';
import { useRamazanUi } from './RamazanUI';

export function DailyDuaCard({ dua }: { dua: RamazanDua }) {
  const { colors, dark, language, t } = useRamazanUi();
  const message = [
    dua.title[language],
    dua.arabic,
    dua.transliteration,
    dua.translation[language],
    dua.reference,
    dua.url,
  ].join('\n\n');
  const onError = () => Alert.alert(t.ramazanActionError);
  return (
    <Card style={[s.card, dark ? s.cardDark : s.cardLight]}>
      <Text style={[s.title, { color: colors.text }]}>
        {dua.title[language]}
      </Text>
      <Text selectable style={[s.arabic, { color: colors.text }]}>
        {dua.arabic}
      </Text>
      <Text selectable style={{ color: colors.muted }}>
        {dua.transliteration}
      </Text>
      <Text selectable style={{ color: colors.text }}>
        {dua.translation[language]}
      </Text>
      <Text
        accessibilityRole="link"
        style={{ color: colors.primary }}
        onPress={() => {
          Linking.openURL(dua.url).catch(onError);
        }}
      >
        {dua.reference}
      </Text>
      <View style={s.actions}>
        <View style={s.action}>
          <Button
            title={t.ramazanCopy}
            outline
            onPress={() => {
              try {
                Clipboard.setString(message);
                Alert.alert(t.ramazanCopied);
              } catch {
                onError();
              }
            }}
          />
        </View>
        <View style={s.action}>
          <Button
            title={t.ramazanShare}
            outline
            onPress={() => {
              Share.share({ message }).catch(onError);
            }}
          />
        </View>
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 9 },
  cardDark: {
    backgroundColor: '#051A12',
    borderColor: 'rgba(130, 180, 155, 0.28)',
  },
  cardLight: {
    backgroundColor: '#FFFCF5',
    borderColor: '#E5DAC2',
  },
  title: { fontSize: 16, fontWeight: '700' },
  arabic: {
    fontSize: 24,
    lineHeight: 40,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
});
