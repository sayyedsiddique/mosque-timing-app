import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Bell, Clock3 } from 'lucide-react-native';
import { Screen, Card } from '../components/ui';
import {
  getUnread,
  markRead,
  subscribeInbox,
  syncInbox,
} from '../services/notificationInbox';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';
export function NotificationsScreen() {
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);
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
              String(alarmSettings?.leadMinutes ?? 5),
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
                    {new Date(n.timestamp).toLocaleString(settings.language, {
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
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
const createStyles = (colors: Palette) =>
  StyleSheet.create({
    content: { paddingTop: 12, paddingBottom: 16 },
    empty: { textAlign: 'center', color: colors.muted, marginTop: 24 },
    source: {
      backgroundColor: colors.softGreen,
      borderColor: colors.greenBorder,
      marginBottom: 18,
    },
    label: { fontSize: 11, color: colors.primary, fontWeight: '700' },
    name: { fontSize: 15, color: colors.text, fontWeight: '800', marginTop: 6 },
    note: { fontSize: 10, color: colors.muted, marginTop: 5 },
    item: { flexDirection: 'row', gap: 12, marginBottom: 10 },
    icon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: colors.softGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { fontSize: 13, fontWeight: '800', color: colors.text },
    message: { fontSize: 11, color: colors.muted, marginTop: 4 },
    time: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  });
