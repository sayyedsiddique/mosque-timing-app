import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  Switch,
} from 'react-native';
import { Globe, MapPin, BellRing } from 'lucide-react-native';
import { Screen, SectionTitle, Card } from '../components/ui';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { COLORS } from '../theme';
export function ProfileScreen() {
  const {
    settings,
    updateLanguage,
    updateRadius,
    notificationMosque,
    locationPermissionEnabled,
    openLocationSettings,
  } = useApp();
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const langs = [
    { id: 'en', label: 'English' },
    { id: 'hi', label: 'हिन्दी' },
    { id: 'ur', label: 'اردو' },
  ] as const;
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16 }}>
        <SectionTitle title={t('profile')} />
        <Card style={s.profile}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>M</Text>
          </View>
          <View>
            <Text style={s.user}>Guest User</Text>
            <Text style={s.sub}>MosqueFinderNJamatTiming</Text>
          </View>
        </Card>
        <Text style={s.heading}>{t('settings')}</Text>
        <Card>
          <Pressable
            accessibilityRole="button"
            onPress={openLocationSettings}
            style={s.permissionRow}
          >
            <MapPin color={COLORS.primary} size={18} />
            <View style={s.permissionText}>
              <Text style={s.setting}>Location permission</Text>
              <Text style={s.sub}>
                {locationPermissionEnabled ? 'Enabled' : 'Not enabled'}
              </Text>
            </View>
            <View
              style={[
                s.statusDot,
                locationPermissionEnabled ? s.enabled : s.disabled,
              ]}
            />
          </Pressable>
          <View style={s.divider} />
          <View style={s.row}>
            <Globe color={COLORS.primary} size={17} />
            <Text style={s.setting}>{t('language')}</Text>
          </View>
          <View style={s.options}>
            {langs.map(l => (
              <Pressable
                key={l.id}
                onPress={() => updateLanguage(l.id)}
                style={[s.option, settings.language === l.id && s.selected]}
              >
                <Text
                  style={[
                    s.optionText,
                    settings.language === l.id && s.selectedText,
                  ]}
                >
                  {l.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={s.divider} />
          <View style={s.row}>
            <MapPin color={COLORS.primary} size={17} />
            <Text style={s.setting}>{t('radius')}</Text>
          </View>
          <View style={s.options}>
            {[1, 2, 3, 5].map(r => (
              <Pressable
                key={r}
                onPress={() => updateRadius(r)}
                style={[s.option, settings.radiusKm === r && s.selected]}
              >
                <Text
                  style={[
                    s.optionText,
                    settings.radiusKm === r && s.selectedText,
                  ]}
                >
                  {r} KM
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={s.divider} />
          <JamaatReminderSettings />
        </Card>
        <Text style={s.heading}>Notification mosque</Text>
        <Card>
          <Text style={s.user}>
            {notificationMosque?.name ?? t('noSource')}
          </Text>
          <Text style={s.sub}>
            Reminders use the nearest mosque in your search radius.
          </Text>
        </Card>
        <Text style={s.footer}>Version 0.1.0 · Frontend demo</Text>
      </ScrollView>
    </Screen>
  );
}
function JamaatReminderSettings() {
  const {
    settings,
    toggleNotifications,
    notificationPermission,
    manageNotificationPermission,
  } = useApp();
  const t = (key: string) => STRINGS[settings.language][key] ?? key;
  const action = {
    allowed: 'reminderOpenSettings',
    requestable: 'reminderAllow',
    blocked: 'reminderOpenSettings',
    'exact-alarm': 'reminderOpenAlarms',
    'channel-blocked': 'reminderOpenSettings',
    unavailable: 'reminderRetry',
  } as const;
  const actionLabel =
    notificationPermission === 'checking'
      ? undefined
      : t(action[notificationPermission]);

  return (
    <>
      <View style={s.switchRow}>
        <View style={s.row}>
          <BellRing color={COLORS.primary} size={17} />
          <View>
            <Text style={s.setting}>{t('reminders')}</Text>
            <Text
              accessibilityLiveRegion="polite"
              style={[s.sub, settings.notificationsEnabled && s.selectedText]}
            >
              {t(settings.notificationsEnabled ? 'reminderOn' : 'reminderOff')}
            </Text>
          </View>
        </View>
        <Switch
          accessibilityLabel={t('reminders')}
          value={settings.notificationsEnabled}
          onValueChange={toggleNotifications}
          trackColor={{ true: COLORS.primary, false: '#CBD5CF' }}
        />
      </View>
      <View style={s.reminderPermission}>
        <Text style={s.setting}>{t('reminderPhoneStatus')}</Text>
        <Text accessibilityLiveRegion="polite" style={s.sub}>
          {t(`reminderPermission-${notificationPermission}`)}
        </Text>
        {/* {actionLabel && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={actionLabel}
            onPress={() => manageNotificationPermission()}
            style={s.reminderAction}
          >
            <Text style={[s.setting, s.selectedText]}>{actionLabel}</Text>
          </Pressable>
        )} */}
      </View>
    </>
  );
}
const s = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 19, fontWeight: '800', color: COLORS.primary },
  user: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 11, color: COLORS.muted, marginTop: 4 },
  heading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 23,
    marginBottom: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  permissionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  permissionText: { flex: 1 },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  enabled: { backgroundColor: COLORS.primary },
  disabled: { backgroundColor: '#CBD5CF' },
  setting: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  options: { flexDirection: 'row', gap: 8, marginTop: 13 },
  option: {
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 10,
    backgroundColor: '#F4F7F5',
  },
  optionText: { fontSize: 11, color: COLORS.muted, fontWeight: '700' },
  selected: {
    backgroundColor: COLORS.softGreen,
    borderWidth: 1,
    borderColor: '#B7DDC9',
  },
  selectedText: { color: COLORS.primary },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 17 },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reminderPermission: { marginTop: 14 },
  reminderAction: { alignSelf: 'flex-start', paddingVertical: 10 },
  footer: {
    textAlign: 'center',
    fontSize: 10,
    color: COLORS.muted,
    marginVertical: 25,
  },
});
