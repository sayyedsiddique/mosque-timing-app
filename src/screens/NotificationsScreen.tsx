import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bell, Clock3 } from 'lucide-react-native';
import { Screen, Card } from '../components/ui';
import {
  getUnread,
  markRead,
  subscribeInbox,
  syncInbox,
} from '../services/notificationInbox';
import { DEFAULT_JAMAAT_ALARM_SETTINGS } from '../utils/jamaatSettings';
import { useApp } from '../store/AppContext';
import { getLocaleTag } from '../i18n/languages';
import { STRINGS } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';
export function NotificationsScreen() {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);
  const { settings, notificationMosque, alarmSettings } = useApp();
  const unread = React.useSyncExternalStore(subscribeInbox, getUnread);
  React.useEffect(() => {
    void syncInbox();
  }, []);
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  return (
    <Screen>
      <ScrollView contentContainerStyle={s.content}>
        <Card style={s.source}>
          <Text style={s.label}>{t('source')}</Text>
          <Text style={s.name}>
            {notificationMosque?.name ?? t('noSource')}
          </Text>
          <Text style={s.note}>
            {t('jamaatInfoLead').replace(
              '{n}',
              String(
                alarmSettings?.leadMinutes ??
                  DEFAULT_JAMAAT_ALARM_SETTINGS.leadMinutes,
              ),
            )}
          </Text>
        </Card>
        {unread?.length === 0 && (
          <Text style={s.empty}>{t('noUnreadAlerts')}</Text>
        )}
        {unread?.map(n => (
          <Pressable
            key={n.id}
            accessibilityRole="button"
            accessibilityHint={t('markAlertRead')}
            onPress={() => markRead(n.id)}
          >
            <Card style={s.item}>
              <View style={s.icon}>
                <Bell size={17} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{n.title}</Text>
                <Text style={s.message}>{n.message}</Text>
                <View style={s.time}>
                  <Clock3 size={11} color={colors.muted} />
                  <Text style={s.note}>
                    {new Date(n.timestamp).toLocaleString(
                      getLocaleTag(settings.language),
                      {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      },
                    )}
                  </Text>
                </View>
              </View>
            </Card>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}
const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    content: { paddingTop: 12, paddingBottom: 16 },
    empty: { textAlign: 'center', color: colors.muted, marginTop: 24 },
    source: {
      backgroundColor: dark ? colors.softGreen : '#FCF8EE',
      borderColor: dark ? colors.greenBorder : '#DEC687',
      marginBottom: 18,
    },
    label: { fontSize: 11, color: colors.primary, fontWeight: '700' },
    name: {
      fontFamily: dark ? undefined : Platform.OS === 'ios' ? 'Georgia' : 'serif',
      fontSize: 16,
      color: dark ? colors.text : '#084B31',
      fontWeight: dark ? '800' : '700',
      marginTop: 6,
    },
    note: { fontSize: 10.5, color: colors.muted, marginTop: 5 },
    item: { flexDirection: 'row', gap: 12, marginBottom: 10 },
    icon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: dark ? colors.softGreen : colors.softWarning,
      borderWidth: dark ? 0 : 1,
      borderColor: dark ? 'transparent' : 'rgba(220, 198, 146, 0.65)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontSize: 13, fontWeight: '800', color: colors.text },
    message: { fontSize: 11, color: colors.muted, marginTop: 4 },
    time: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  });
