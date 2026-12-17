import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  Switch,
} from 'react-native';
import {
  Globe,
  MapPin,
  Bell,
  Moon,
  Orbit,
  Route,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { Screen, Card } from '../components/ui';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';
import Svg, { Path } from 'react-native-svg';

function Tile({ icon: Icon }: { icon: LucideIcon }) {
  const { colors } = useAppTheme();
  return (
    <View style={[layout.tile, { backgroundColor: colors.softGreen }]}>
      <Icon size={20} strokeWidth={1.8} color={colors.primary} />
    </View>
  );
}

const layout = StyleSheet.create({
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export function ProfileScreen() {
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);

  const {
    settings,
    registration,
    updateTheme,
    updateLanguage,
    updateRadius,

    locationPermissionEnabled,
    openLocationSettings,
  } = useApp();
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const { user, status } = registration;
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={settings.language === 'ur' ? s.rtl : s.ltr}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.header}>
          <View pointerEvents="none" style={s.mosque}>
            <Svg width={105} height={70} viewBox="0 0 105 70">
              <Path
                fill={colors.primary}
                d="M48 5a6 6 0 1 0 7 7A7 7 0 1 1 48 5M47 17h2v8c9 11 32 12 32 36v9H15v-9c0-24 23-25 32-36ZM89 70V34h-2v-4h2V20h-2q0-6 6-11V3h1v6q6 5 6 11h-2v10h2v4h-2v36Z"
              />
            </Svg>
          </View>
          <Text style={s.title}>{t('profile')}</Text>
          <Text style={s.subtitle}>{t('profileSubtitle')}</Text>
        </View>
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
        <Card style={s.preferences}>
          <Pressable
            accessibilityRole="button"
            onPress={openLocationSettings}
            style={s.permissionRow}
          >
            <Tile icon={MapPin} />
            <View style={s.permissionText}>
              <Text style={s.setting}>{t('locationAccess')}</Text>
              <Text style={s.sub}>
                {t(locationPermissionEnabled ? 'accessOn' : 'accessOff')}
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
          <PreferenceOptionGroup
            icon={Globe}
            title={t('language')}
            options={['en', 'hi', 'ur'] as const}
            value={settings.language}
            label={id => STRINGS[id].nativeLanguage}
            onChange={updateLanguage}
          />
          <View style={s.divider} />
          <PreferenceOptionGroup
            icon={Orbit}
            title={t('radius')}
            options={[1, 2, 3, 5]}
            value={settings.radiusKm}
            label={r => t('radiusUnit').replace('{n}', String(r))}
            onChange={updateRadius}
          />
          <View style={s.divider} />
          <PreferenceOptionGroup
            icon={Moon}
            title={t('appearance')}
            options={['dark', 'light'] as const}
            value={settings.themeMode}
            label={t}
            onChange={updateTheme}
          />
          <View style={s.divider} />
          <NotificationPreferences />
        </Card>
      </ScrollView>
    </Screen>
  );
}

function PreferenceOptionGroup<T extends string | number>({
  icon,
  title,
  options,
  value,
  label,
  onChange,
}: {
  icon: LucideIcon;
  title: string;
  options: readonly T[];
  value: T;
  label: (id: T) => string;
  onChange: (id: T) => void;
}) {
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={s.row}>
      <Tile icon={icon} />
      <View style={s.permissionText}>
        <Text style={s.setting}>{title}</Text>
        <View style={s.options}>
          {options.map(id => {
            const selected = id === value;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={label(id)}
                accessibilityState={{ selected }}
                onPress={() => onChange(id)}
                style={[s.option, selected && s.selected]}
              >
                <Text style={[s.optionText, selected && s.selectedText]}>
                  {label(id)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function TogglePreferenceRow({
  icon,
  title,
  description,
  value,
  onChange,
  disabled = false,
  status,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  value: boolean;
  onChange: (enabled: boolean) => void;
  disabled?: boolean;
  status?: string;
}) {
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={s.permissionRow}>
      <Tile icon={icon} />
      <View style={s.permissionText}>
        <Text style={s.setting}>{title}</Text>
        <Text style={s.sub}>{description}</Text>
        {status && (
          <Text accessibilityLiveRegion="polite" style={s.warning}>
            {status}
          </Text>
        )}
      </View>
      <Switch
        accessibilityLabel={title}
        accessibilityHint={status ?? description}
        disabled={disabled}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.filled, false: colors.inactive }}
      />
    </View>
  );
}

function NotificationPreferences() {
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);
  const {
    settings,
    toggleNotifications,
    toggleJamaat,
    toggleJourneyMonitoring,
    notificationPermission,
    manageNotificationPermission,
  } = useApp();
  const t = (key: string) => STRINGS[settings.language][key] ?? key;
  const active =
    settings.notificationsEnabled && notificationPermission === 'allowed';
  const changeTravel = (enabled: boolean) => {
    if (!enabled) return toggleJourneyMonitoring(false);
    Alert.alert(t('journey'), t('journeyInfo'), [
      { text: t('travelCancel'), style: 'cancel' },
      {
        text: t('travelContinue'),
        onPress: () => toggleJourneyMonitoring(true),
      },
    ]);
  };
  return (
    <>
      <TogglePreferenceRow
        icon={Bell}
        title={t('notificationHeading')}
        description={t('notificationInfo')}
        value={active}
        disabled={notificationPermission === 'checking'}
        status={
          settings.notificationsEnabled && !active
            ? t('reminderPermission-' + notificationPermission)
            : undefined
        }
        onChange={enabled => {
          if (enabled && settings.notificationsEnabled && !active)
            return manageNotificationPermission();
          toggleNotifications(enabled);
        }}
      />
      <View style={[s.branch, !active && s.dim]}>
        <View style={s.switchRow}>
          <TogglePreferenceRow
            icon={Users}
            title={t('reminders')}
            description={t('jamaatInfo')}
            disabled={!active}
            value={active && settings.jamaatEnabled !== false}
            onChange={toggleJamaat}
          />
        </View>
        <View style={s.switchRow}>
          <TogglePreferenceRow
            icon={Route}
            title={t('journey')}
            description={t('travelSummary')}
            disabled={!active}
            value={active && !!settings.journeyMonitoring}
            onChange={changeTravel}
          />
        </View>
      </View>
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    header: {
      paddingTop: 18,
      paddingBottom: 16,
      paddingStart: 6,
      paddingEnd: 74,
    },
    mosque: { position: 'absolute', end: 0, bottom: 0, opacity: 0.19 },
    title: { fontSize: 22, fontWeight: '800', color: colors.text },
    subtitle: { fontSize: 12, color: colors.text, marginTop: 4 },
    preferences: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 18,
    },
    profile: {
      paddingVertical: 12,
      borderRadius: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 16,
      backgroundColor: colors.filled,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontSize: 19, fontWeight: '800', color: colors.onFilled },
    user: { fontSize: 15, fontWeight: '800', color: colors.text },
    sub: { fontSize: 12, color: colors.muted, marginTop: 4 },
    heading: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      marginTop: 23,
      marginBottom: 10,
    },
    row: {
      flexDirection: 'row',
      gap: 11,
      paddingVertical: 3,
      alignItems: 'flex-start',
    },
    permissionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    permissionText: { flex: 1 },
    statusDot: { width: 10, height: 10, borderRadius: 5 },
    enabled: { backgroundColor: colors.primary },
    disabled: { backgroundColor: colors.inactive },
    setting: { fontSize: 14, fontWeight: '700', color: colors.text },
    options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 },
    option: {
      paddingVertical: 9,
      paddingHorizontal: 11,
      borderRadius: 10,
      backgroundColor: colors.subtle,
    },
    optionText: { fontSize: 12, color: colors.text, fontWeight: '700' },
    selected: { backgroundColor: colors.filled },
    selectedText: { color: colors.onFilled },

    divider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
    branch: {
      marginStart: 12,
      paddingStart: 12,
      borderStartWidth: 1,
      borderColor: colors.border,
    },
    switchRow: {
      paddingTop: 10,
      marginTop: 10,
      borderTopWidth: 1,
      borderColor: colors.border,
    },
    dim: { opacity: 0.5 },
    warning: { fontSize: 12, color: colors.warningText, marginTop: 4 },
    rtl: { direction: 'rtl', paddingBottom: 32 },
    ltr: { direction: 'ltr', paddingBottom: 32 },
  });
