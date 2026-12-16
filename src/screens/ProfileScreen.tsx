import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  Switch,
} from 'react-native';
import { Globe, MapPin, BellRing, Moon } from 'lucide-react-native';
import { Screen, SectionTitle, Card } from '../components/ui';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';
export function ProfileScreen() {
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);

  const {
    settings,
    registration,
    updateTheme,
    updateLanguage,
    updateRadius,
    notificationMosque,
    locationPermissionEnabled,
    openLocationSettings,
  } = useApp();
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const { user, status } = registration;
  const langs = [
    { id: 'en', label: 'English' },
    { id: 'hi', label: 'हिन्दी' },
    { id: 'ur', label: 'اردو' },
  ] as const;
  return (
    <Screen>
      <ScrollView>
        <SectionTitle title={t('profile')} />
        <Card style={s.profile}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>
              {user?.username.charAt(0).toUpperCase() || 'M'}
            </Text>
          </View>
          <View style={s.permissionText}>
            {status === 'checking' ? (
              <Text style={s.sub}>{t('profileChecking')}</Text>
            ) : status === 'error' ? (
              <Pressable accessibilityRole="button" onPress={registration.load}>
                <Text style={s.sub}>{t('profileReadError')}</Text>
                <Text style={s.user}>{t('reminderRetry')}</Text>
              </Pressable>
            ) : (
              <>
                <Text style={s.user}>
                  {user?.username ?? t('profileGuest')}
                </Text>
                {user && <Text style={s.sub}>{user.mobileNumber}</Text>}
              </>
            )}
          </View>
        </Card>
        <Text style={s.heading}>{t('settings')}</Text>
        <Card>
          <Pressable
            accessibilityRole="button"
            onPress={openLocationSettings}
            style={s.permissionRow}
          >
            <MapPin color={colors.primary} size={18} />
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
            <Globe color={colors.primary} size={17} />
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
            <MapPin color={colors.primary} size={17} />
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
          <View style={s.row}>
            <Moon color={colors.primary} size={17} />
            <Text style={s.setting}>{t('appearance')}</Text>
          </View>
          <View style={s.options}>
            {(['dark', 'light'] as const).map(mode => {
              const selected = settings.themeMode === mode;
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="button"
                  accessibilityLabel={t(mode)}
                  accessibilityState={{ selected }}
                  onPress={() => updateTheme(mode)}
                  style={[s.option, selected && s.selected]}
                >
                  <Text style={[s.optionText, selected && s.selectedText]}>
                    {t(mode)}
                  </Text>
                </Pressable>
              );
            })}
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
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);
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
          <BellRing color={colors.primary} size={17} />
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
          trackColor={{ true: colors.filled, false: colors.inactive }}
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
const createStyles = (colors: Palette) =>
  StyleSheet.create({
    profile: { flexDirection: 'row', alignItems: 'center', gap: 13 },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: colors.softGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontSize: 19, fontWeight: '800', color: colors.primary },
    user: { fontSize: 15, fontWeight: '800', color: colors.text },
    sub: { fontSize: 11, color: colors.muted, marginTop: 4 },
    heading: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.text,
      marginTop: 23,
      marginBottom: 10,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    permissionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    permissionText: { flex: 1 },
    statusDot: { width: 10, height: 10, borderRadius: 5 },
    enabled: { backgroundColor: colors.primary },
    disabled: { backgroundColor: colors.inactive },
    setting: { fontSize: 13, fontWeight: '700', color: colors.text },
    options: { flexDirection: 'row', gap: 8, marginTop: 13 },
    option: {
      paddingVertical: 9,
      paddingHorizontal: 13,
      borderRadius: 10,
      backgroundColor: colors.subtle,
    },
    optionText: { fontSize: 11, color: colors.muted, fontWeight: '700' },
    selected: {
      backgroundColor: colors.softGreen,
      borderWidth: 1,
      borderColor: colors.greenBorder,
    },
    selectedText: { color: colors.primary },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: 17 },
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
      color: colors.muted,
      marginVertical: 25,
    },
  });
