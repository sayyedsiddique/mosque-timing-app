import React from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  I18nManager,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  Bell,
  BellRing,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  LogOut,
  MapPin,
  Moon,
  Orbit,
  Settings,
  Timer,
  Users,
  Vibrate,
  Volume2,
  type LucideIcon,
} from 'lucide-react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useApp } from '../store/AppContext';
import { LanguagePickerModal } from '../components/LanguagePickerModal';
import { getLanguageMeta, isRtlLanguage } from '../i18n/languages';
import { STRINGS } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';
import {
  REMINDER_DURATIONS,
  REMIND_BEFORE_OPTIONS,
} from '../utils/jamaatSettings';
import {
  getAndroidAlarmCapabilities,
  getIosAlarmCapabilities,
  openBatteryOptimizationSettings,
  type AndroidAlarmCapabilities,
  type IosAlarmCapabilities,
} from '../services/jamaatAlarmNative';
import {
  openJamaatPermissionSettings,
  scheduleTestJamaatReminder,
  stopActiveJamaatReminder,
} from '../services/notificationService';

const profileHeaderBg = require('../assets/profile-header-bg.jpg');
const profileHeaderBgLight = require('../assets/profile-header-bg-light.jpg');
const SERIF_FONT = Platform.OS === 'ios' ? 'Georgia' : 'serif';

function GoldShimmerLine({
  position,
  id,
}: {
  position: 'top' | 'bottom';
  id: string;
}) {
  return (
    <View
      pointerEvents="none"
      style={[
        shimmerStyles.line,
        position === 'top' ? shimmerStyles.top : shimmerStyles.bottom,
      ]}
    >
      <Svg width="100%" height={2}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#D4AF5A" stopOpacity={0} />
            <Stop offset="0.35" stopColor="#D4AF5A" stopOpacity={0.3} />
            <Stop offset="0.5" stopColor="#FFF0A8" stopOpacity={0.95} />
            <Stop offset="0.65" stopColor="#D4AF5A" stopOpacity={0.3} />
            <Stop offset="1" stopColor="#D4AF5A" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={2} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const shimmerStyles = StyleSheet.create({
  line: { position: 'absolute', left: 18, right: 18, height: 2, zIndex: 3 },
  top: { top: -1 },
  bottom: { bottom: -1 },
});

function Tile({
  icon: Icon,
  size = 'md',
}: {
  icon: LucideIcon;
  size?: 'md' | 'sm';
}) {
  const { mode } = useAppTheme();
  const dark = mode === 'dark';
  const tileStyle = React.useMemo(
    () =>
      StyleSheet.create({
        box: {
          width: size === 'sm' ? 36 : 42,
          height: size === 'sm' ? 36 : 42,
          borderRadius: size === 'sm' ? 11 : 13,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: dark ? '#081C15' : '#F7EBD0',
          borderColor: dark
            ? 'rgba(46, 138, 98, 0.42)'
            : 'rgba(220, 198, 146, 0.65)',
        },
      }),
    [dark, size],
  );
  const iconSize = size === 'sm' ? 18 : 20;
  return (
    <View style={tileStyle.box}>
      <Icon
        size={iconSize}
        strokeWidth={1.85}
        color={dark ? '#F6C853' : '#0B5D3C'}
      />
    </View>
  );
}

function OptionPill({
  label,
  selected,
  onPress,
  dark,
  colors,
  styles,
  gradientId,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  dark: boolean;
  colors: Palette;
  styles: ReturnType<typeof createStyles>;
  gradientId: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      {selected && (
        <View pointerEvents="none" style={styles.optionFillClip}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={dark ? '#0C6B46' : '#0F744C'} />
                <Stop offset="0.55" stopColor={dark ? '#05422B' : '#05432B'} />
                <Stop offset="1" stopColor={dark ? '#03291A' : '#022618'} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${gradientId})`} />
          </Svg>
        </View>
      )}
      <Text
        style={[
          styles.optionText,
          selected && styles.selectedText,
          !dark && !selected && { color: colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ProfileScreen() {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const screenBg = dark ? '#000000' : '#FBF6EC';
  const s = React.useMemo(
    () => createStyles(colors, dark, screenBg),
    [colors, dark, screenBg],
  );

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
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [languageModalOpen, setLanguageModalOpen] = React.useState(false);
  const logoutBusy = React.useRef(false);
  const isRtl = isRtlLanguage(settings.language) || I18nManager.isRTL;
  const Chevron = isRtl ? ChevronLeft : ChevronRight;
  const headerTopPadding = Math.max(insets.top + 18, 32);

  const performLogout = async () => {
    if (logoutBusy.current) return;
    logoutBusy.current = true;
    setLoggingOut(true);
    try {
      await registration.logout();
    } catch {
      Alert.alert(t('logoutErrorTitle'), t('logoutErrorDesc'));
    } finally {
      logoutBusy.current = false;
      setLoggingOut(false);
    }
  };

  const confirmLogout = () => {
    if (logoutBusy.current || !user) return;
    Alert.alert(t('logoutConfirmTitle'), t('logoutConfirmBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout'),
        style: 'destructive',
        onPress: () => {
          performLogout().catch(() => {});
        },
      },
    ]);
  };

  return (
    <View style={s.screen}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentContainerStyle={
          isRtlLanguage(settings.language) ? s.rtl : s.ltr
        }
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <View style={[s.header, { paddingTop: headerTopPadding }]}>
          {dark ? (
            <View pointerEvents="none" style={s.headerBgWrap}>
              <Image
                source={profileHeaderBg}
                resizeMode="cover"
                style={[
                  s.headerBgImage,
                  isRtl && s.flipHorizontal,
                ]}
              />
              <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient
                    id="profileHeaderFadeBottom"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <Stop offset="0" stopColor="#000000" stopOpacity={0.22} />
                    <Stop offset="0.58" stopColor="#000000" stopOpacity={0} />
                    <Stop offset="1" stopColor={screenBg} stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect
                  width="100%"
                  height="100%"
                  fill="url(#profileHeaderFadeBottom)"
                />
              </Svg>
            </View>
          ) : (
            <View pointerEvents="none" style={s.headerBgWrap}>
              <Image
                source={profileHeaderBgLight}
                resizeMode="cover"
                style={[
                  s.headerBgImage,
                  isRtl && s.flipHorizontal,
                ]}
              />
              <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient
                    id="profileHeaderLightFade"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <Stop offset="0" stopColor="#F9F4EB" stopOpacity={0} />
                    <Stop offset="0.65" stopColor="#F9F4EB" stopOpacity={0.14} />
                    <Stop offset="1" stopColor={screenBg} stopOpacity={1} />
                  </LinearGradient>
                </Defs>
                <Rect
                  width="100%"
                  height="100%"
                  fill="url(#profileHeaderLightFade)"
                />
              </Svg>
            </View>
          )}
          <Text accessibilityRole="header" style={s.title}>
            {t('profile')}
          </Text>
          <Text style={s.subtitle}>{t('profileSubtitle')}</Text>
        </View>

        <View style={s.body}>
          <View style={s.profileCard}>
            {dark ? (
              <View pointerEvents="none" style={s.profileBgClip}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient
                      id="profileCardFill"
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="1"
                    >
                      <Stop offset="0" stopColor="#121410" />
                      <Stop offset="0.5" stopColor="#08120E" />
                      <Stop offset="1" stopColor="#0D0F0C" />
                    </LinearGradient>
                    <RadialGradient
                      id="profileTopGlow"
                      cx="50%"
                      cy="0%"
                      rx="36%"
                      ry="65%"
                    >
                      <Stop
                        offset="0"
                        stopColor="#FFD977"
                        stopOpacity={0.22}
                      />
                      <Stop
                        offset="1"
                        stopColor="#08120E"
                        stopOpacity={0}
                      />
                    </RadialGradient>
                    <RadialGradient
                      id="profileBottomGlow"
                      cx="50%"
                      cy="100%"
                      rx="38%"
                      ry="62%"
                    >
                      <Stop
                        offset="0"
                        stopColor="#FFD977"
                        stopOpacity={0.2}
                      />
                      <Stop
                        offset="1"
                        stopColor="#08120E"
                        stopOpacity={0}
                      />
                    </RadialGradient>
                  </Defs>
                  <Rect
                    width="100%"
                    height="100%"
                    fill="url(#profileCardFill)"
                  />
                  <Rect
                    width="100%"
                    height="100%"
                    fill="url(#profileTopGlow)"
                  />
                  <Rect
                    width="100%"
                    height="100%"
                    fill="url(#profileBottomGlow)"
                  />
                </Svg>
              </View>
            ) : (
              <View pointerEvents="none" style={s.profileBgClip}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient
                      id="profileCardFillLight"
                      x1="0"
                      y1="0"
                      x2="1"
                      y2="1"
                    >
                      <Stop offset="0" stopColor="#FCF8EE" />
                      <Stop offset="0.55" stopColor="#FAF3E5" />
                      <Stop offset="1" stopColor="#F7EFE0" />
                    </LinearGradient>
                  </Defs>
                  <Rect
                    width="100%"
                    height="100%"
                    fill="url(#profileCardFillLight)"
                  />
                </Svg>
              </View>
            )}
            {dark && <GoldShimmerLine position="top" id="profileTopShimmer" />}
            {dark && (
              <GoldShimmerLine position="bottom" id="profileBottomShimmer" />
            )}

            <View style={s.avatar}>
              <View pointerEvents="none" style={s.avatarFillClip}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient
                      id="avatarEmerald"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <Stop offset="0" stopColor="#0E6D48" />
                      <Stop offset="0.55" stopColor="#05472D" />
                      <Stop offset="1" stopColor="#022517" />
                    </LinearGradient>
                  </Defs>
                  <Rect
                    width="100%"
                    height="100%"
                    fill="url(#avatarEmerald)"
                  />
                </Svg>
              </View>
              <Text style={s.avatarText}>
                {user?.username.charAt(0).toUpperCase() || 'M'}
              </Text>
            </View>

            <View style={s.permissionText}>
              {status === 'checking' ? (
                <Text style={s.sub}>{t('profileChecking')}</Text>
              ) : status === 'error' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={registration.load}
                >
                  <Text style={s.sub}>{t('profileReadError')}</Text>
                  <Text style={s.user}>{t('reminderRetry')}</Text>
                </Pressable>
              ) : (
                <>
                  <Text style={s.user}>
                    {user?.username ?? t('profileGuest')}
                  </Text>
                  <Text style={s.sub}>
                    {user ? user.mobileNumber : t('profileGuestSubtitle')}
                  </Text>
                </>
              )}
            </View>

            <Chevron
              size={20}
              strokeWidth={2.2}
              color={dark ? '#F5F7F5' : '#14241E'}
            />
          </View>

          <View style={s.sectionHeader}>
            <Settings
              size={20}
              strokeWidth={1.9}
              color={dark ? '#F6C853' : '#0A5E3E'}
            />
            <Text style={s.heading}>{t('settings')}</Text>
            <View pointerEvents="none" style={s.headingLineWrap}>
              <Svg width="100%" height={2}>
                <Defs>
                  <LinearGradient
                    id="preferencesRule"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="0"
                  >
                    <Stop
                      offset="0"
                      stopColor={dark ? '#D9B85B' : '#D5B05A'}
                      stopOpacity={dark ? 0.5 : 0.9}
                    />
                    <Stop
                      offset="0.48"
                      stopColor={dark ? '#28D994' : '#DEC074'}
                      stopOpacity={dark ? 0.85 : 0.72}
                    />
                    <Stop
                      offset="1"
                      stopColor={dark ? '#0D4730' : '#EFE2BE'}
                      stopOpacity={0}
                    />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height={1.8} fill="url(#preferencesRule)" />
              </Svg>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={openLocationSettings}
            style={({ pressed }) => [s.prefCard, pressed && s.pressed]}
          >
            <View style={s.permissionRow}>
              <Tile icon={MapPin} />
              <View style={s.permissionText}>
                <Text style={s.setting}>{t('locationAccess')}</Text>
                <Text style={s.sub}>{t('locationAccessDesc')}</Text>
              </View>
              <View
                style={[
                  s.statusPill,
                  locationPermissionEnabled
                    ? s.statusPillOn
                    : s.statusPillOff,
                ]}
              >
                <View
                  style={[
                    s.statusDot,
                    locationPermissionEnabled ? s.enabled : s.disabled,
                  ]}
                />
                <Text
                  style={[
                    s.statusPillText,
                    locationPermissionEnabled
                      ? s.statusTextOn
                      : s.statusTextOff,
                  ]}
                >
                  {t(locationPermissionEnabled ? 'accessOn' : 'accessOff')}
                </Text>
              </View>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('language')}, ${getLanguageMeta(settings.language).label}`}
            onPress={() => setLanguageModalOpen(true)}
            style={({ pressed }) => [s.prefCard, pressed && s.pressed]}
          >
            <View style={s.permissionRow}>
              <Tile icon={Globe} />
              <View style={s.permissionText}>
                <Text style={s.setting}>{t('language')}</Text>
                <Text style={s.sub}>{t('languageDesc')}</Text>
              </View>
              <Text
                numberOfLines={1}
                style={[s.sub, { maxWidth: 128, textAlign: 'right' }]}
              >
                {getLanguageMeta(settings.language).nativeName}
              </Text>
              <Chevron size={18} color={colors.muted} />
            </View>
          </Pressable>

          <LanguagePickerModal
            visible={languageModalOpen}
            value={settings.language}
            onConfirm={nextLanguage => {
              updateLanguage(nextLanguage);
              setLanguageModalOpen(false);
            }}
            onCancel={() => setLanguageModalOpen(false)}
          />

          <PreferenceOptionGroup
            icon={Orbit}
            title={t('radius')}
            description={t('radiusDesc')}
            options={[1, 2, 3, 5]}
            value={settings.radiusKm}
            label={r => t('radiusUnit').replace('{n}', String(r))}
            onChange={updateRadius}
            groupKey="radius"
          />

          <PreferenceOptionGroup
            icon={Moon}
            title={t('appearance')}
            description={t('appearanceDesc')}
            options={['dark', 'light'] as const}
            value={settings.themeMode}
            label={t}
            onChange={updateTheme}
            groupKey="theme"
          />

          <NotificationPreferences />

          {status === 'ready' && user ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('logout')}
              accessibilityState={{ disabled: loggingOut, busy: loggingOut }}
              disabled={loggingOut}
              onPress={confirmLogout}
              style={({ pressed }) => [
                s.logoutCard,
                loggingOut && s.dim,
                pressed && s.pressed,
              ]}
            >
              <View style={s.permissionRow}>
                <View style={s.logoutTile}>
                  {loggingOut ? (
                    <ActivityIndicator size="small" color={colors.danger} />
                  ) : (
                    <LogOut
                      size={20}
                      strokeWidth={1.85}
                      color={colors.danger}
                      style={isRtl ? s.flipHorizontal : undefined}
                    />
                  )}
                </View>
                <View style={s.permissionText}>
                  <Text style={s.logoutText}>{t('logout')}</Text>
                  <Text style={s.sub}>{t('logoutDesc')}</Text>
                </View>
                <Chevron
                  size={18}
                  strokeWidth={2}
                  color={colors.danger}
                />
              </View>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

function PreferenceOptionGroup<T extends string | number>({
  icon,
  title,
  description,
  options,
  value,
  label,
  onChange,
  groupKey,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  options: readonly T[];
  value: T;
  label: (id: T) => string;
  onChange: (id: T) => void;
  groupKey: string;
}) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const s = React.useMemo(
    () => createStyles(colors, dark, dark ? '#000000' : colors.background),
    [colors, dark],
  );
  return (
    <View style={s.prefCard}>
      <View style={s.row}>
        <Tile icon={icon} />
        <View style={s.permissionText}>
          <Text style={s.setting}>{title}</Text>
          <Text style={s.sub}>{description}</Text>
          <View style={s.options}>
            {options.map(id => (
              <OptionPill
                key={id}
                label={label(id)}
                selected={id === value}
                onPress={() => onChange(id)}
                dark={dark}
                colors={colors}
                styles={s}
                gradientId={`opt_${groupKey}_${String(id)}`}
              />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function NotificationSwitch({
  title,
  hint,
  value,
  disabled,
  onChange,
}: {
  title: string;
  hint: string;
  value: boolean;
  disabled?: boolean;
  onChange: (enabled: boolean) => void;
}) {
  const { mode } = useAppTheme();
  const dark = mode === 'dark';
  return (
    <Switch
      accessibilityLabel={title}
      accessibilityHint={hint}
      disabled={disabled}
      value={value}
      onValueChange={onChange}
      thumbColor="#FFFFFF"
      ios_backgroundColor={dark ? '#4B524E' : '#C6CECA'}
      trackColor={{
        true: dark ? '#0D8A5A' : '#0E7B52',
        false: dark ? '#4B524E' : '#C6CECA',
      }}
    />
  );
}

function NotificationPreferences() {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const s = React.useMemo(
    () => createStyles(colors, dark, dark ? '#000000' : colors.background),
    [colors, dark],
  );
  const {
    settings,
    alarmSettings,
    notificationMosque,
    toggleNotifications,
    toggleTimingAlerts,
    toggleJamaat,
    toggleJourneyMonitoring,
    toggleReminderSound,
    toggleReminderVibration,
    toggleSilentModeAlarm,
    updateReminderDuration,
    updateRemindBeforeMinutes,
    toggleCriticalAlerts,
    notificationPermission,
    manageNotificationPermission,
  } = useApp();
  const t = (key: string) => STRINGS[settings.language][key] ?? key;

  const [androidCaps, setAndroidCaps] =
    React.useState<AndroidAlarmCapabilities | null>(null);
  const [iosCaps, setIosCaps] = React.useState<IosAlarmCapabilities | null>(
    null,
  );
  const [testBusy, setTestBusy] = React.useState(false);

  const refreshCaps = React.useCallback(() => {
    if (Platform.OS === 'android') {
      getAndroidAlarmCapabilities()
        .then(caps => setAndroidCaps(caps))
        .catch(() => {});
    } else if (Platform.OS === 'ios') {
      getIosAlarmCapabilities()
        .then(caps => setIosCaps(caps))
        .catch(() => {});
    }
  }, []);

  React.useEffect(() => {
    refreshCaps();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refreshCaps();
    });
    return () => sub.remove();
  }, [refreshCaps]);

  const active =
    settings.notificationsEnabled &&
    (notificationPermission === 'allowed' ||
      (Platform.OS === 'android' && notificationPermission === 'exact-alarm'));
  // A blocked Jamaat channel does not block the separate timing channel.
  const timingAllowed = active ||
    (settings.notificationsEnabled && notificationPermission === 'channel-blocked');
  const jamaatActive = active && settings.jamaatEnabled !== false;
  const masterActive = active;
  const fallback = notificationPermission === 'exact-alarm';
  const masterStatus =
    settings.notificationsEnabled && notificationPermission !== 'allowed'
      ? t('reminderPermission-' + notificationPermission)
      : undefined;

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

  const changeSilentModeAlarm = (enabled: boolean) => {
    if (!enabled) return toggleSilentModeAlarm(false);
    Alert.alert(
      t('silentModeAlarmConfirmTitle'),
      t('silentModeAlarmConfirmBody'),
      [
        { text: t('travelCancel'), style: 'cancel' },
        {
          text: t('travelContinue'),
          onPress: () => {
            toggleSilentModeAlarm(true);
            refreshCaps();
          },
        },
      ],
    );
  };

  const handleTestReminder = async () => {
    if (testBusy || !jamaatActive || fallback) return;
    setTestBusy(true);
    try {
      await scheduleTestJamaatReminder(alarmSettings, notificationMosque);
      Alert.alert(t('testReminder'), t('testReminderScheduled'));
      refreshCaps();
    } catch {
      Alert.alert(t('testReminder'), t('testReminderFailed'));
    } finally {
      setTestBusy(false);
    }
  };

  const handleStopReminder = async () => {
    await stopActiveJamaatReminder();
    Alert.alert(t('reminders'), t('reminderStopped'));
    refreshCaps();
  };

  const alarmVolumeZero =
    Platform.OS === 'android' &&
    alarmSettings.silentModeAlarmEnabled &&
    androidCaps != null &&
    androidCaps.maxAlarmVolume > 0 &&
    androidCaps.alarmVolume === 0;
  const dndActive =
    Platform.OS === 'android' &&
    androidCaps != null &&
    androidCaps.dndFilter !== 1 &&
    androidCaps.dndFilter !== 0;
  const noVibrator =
    Platform.OS === 'android' &&
    androidCaps != null &&
    !androidCaps.hasVibrator;
  const batteryRestricted =
    Platform.OS === 'android' &&
    androidCaps != null &&
    !androidCaps.batteryOptimizationIgnored;

  return (
    <View style={[s.prefCard, s.notifCard]}>
      <View pointerEvents="none" style={s.notifGlow}>
        <Svg width="100%" height={3}>
          <Defs>
            <LinearGradient
              id="notifBottomGlow"
              x1="0"
              y1="0"
              x2="1"
              y2="0"
            >
              <Stop
                offset="0"
                stopColor={dark ? '#1DB579' : '#26A573'}
                stopOpacity={0}
              />
              <Stop
                offset="0.35"
                stopColor={dark ? '#1DB579' : '#26A573'}
                stopOpacity={dark ? 0.28 : 0.16}
              />
              <Stop
                offset="0.5"
                stopColor={dark ? '#4AF3B6' : '#189665'}
                stopOpacity={dark ? 0.85 : 0.4}
              />
              <Stop
                offset="0.65"
                stopColor={dark ? '#1DB579' : '#26A573'}
                stopOpacity={dark ? 0.28 : 0.16}
              />
              <Stop
                offset="1"
                stopColor={dark ? '#1DB579' : '#26A573'}
                stopOpacity={0}
              />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={2} fill="url(#notifBottomGlow)" />
        </Svg>
      </View>

      <View style={s.permissionRow}>
        <Tile icon={Bell} />
        <View style={s.permissionText}>
          <Text style={s.setting}>{t('notificationHeading')}</Text>
          <Text style={s.sub}>{t('notificationInfo')}</Text>
          {masterStatus && (
            <Text accessibilityLiveRegion="polite" style={s.warning}>
              {masterStatus}
            </Text>
          )}
          {settings.notificationsEnabled &&
            notificationPermission === 'exact-alarm' && (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  openJamaatPermissionSettings('exact-alarm').catch(() => {})
                }
              >
                <Text style={s.actionLink}>{t('reminderOpenAlarms')}</Text>
              </Pressable>
            )}
          {settings.notificationsEnabled &&
            (notificationPermission === 'blocked' ||
              notificationPermission === 'channel-blocked' ||
              notificationPermission === 'requestable' ||
              notificationPermission === 'unavailable') && (
              <Pressable
                accessibilityRole="button"
                onPress={() => manageNotificationPermission()}
              >
                <Text style={s.actionLink}>{t('reminderOpenSettings')}</Text>
              </Pressable>
            )}
        </View>
        <NotificationSwitch
          title={t('notificationHeading')}
          hint={masterStatus ?? t('notificationInfo')}
          disabled={notificationPermission === 'checking'}
          value={settings.notificationsEnabled}
          onChange={toggleNotifications}
        />
      </View>

      <View style={[s.branchList, !masterActive && s.dim]}>
        <View style={s.branchRow}>
          <View pointerEvents="none" style={s.branchStem} />
          <View style={s.branchContent}>
            <View style={s.branchDivider} />
            <View style={s.branchItemRow}>
              <View pointerEvents="none" style={s.branchElbowWrap}>
                <View style={[s.branchElbow, s.branchElbowFirst]} />
              </View>
              <Tile icon={BellRing} size="sm" />
              <View style={s.permissionText}>
                <Text style={s.setting}>Timing Change Alerts</Text>
                <Text style={s.sub}>
                  Get notified when your favourite mosque updates its prayer
                  timings.
                </Text>
              </View>
              <NotificationSwitch
                title="Timing Change Alerts"
                hint="Get notified when your favourite mosque updates its prayer timings."
                disabled={!timingAllowed}
                value={timingAllowed && settings.timingAlertsEnabled !== false}
                onChange={toggleTimingAlerts}
              />
            </View>
            <View style={s.branchItemRow}>
              <View pointerEvents="none" style={s.branchElbowWrap}>
                <View style={s.branchElbow} />
              </View>
              <Tile icon={Users} size="sm" />
              <View style={s.permissionText}>
                <Text style={s.setting}>{t('reminders')}</Text>
                <Text style={s.sub}>
                  {t('jamaatInfoLead').replace(
                    '{n}',
                    String(alarmSettings.leadMinutes),
                  )}
                </Text>
              </View>
              <NotificationSwitch
                title={t('reminders')}
                hint={t('jamaatInfo')}
                disabled={!masterActive}
                value={masterActive && settings.jamaatEnabled !== false}
                onChange={toggleJamaat}
              />
            </View>
          </View>
        </View>

        <View style={s.branchRow}>
          <View pointerEvents="none" style={s.branchStem} />
          <View style={s.branchContent}>
            <View style={s.branchDivider} />
            <View style={[s.branchItemRow, !jamaatActive && s.dim]}>
              <View pointerEvents="none" style={s.branchElbowWrap}>
                <View style={s.branchElbow} />
              </View>
              <Tile icon={Volume2} size="sm" />
              <View style={s.permissionText}>
                <Text style={s.setting}>{t('reminderSound')}</Text>
                <Text style={s.sub}>{t('reminderSoundDesc')}</Text>
              </View>
              <NotificationSwitch
                title={t('reminderSound')}
                hint={t('reminderSoundDesc')}
                disabled={!jamaatActive}
                value={jamaatActive && alarmSettings.soundEnabled}
                onChange={toggleReminderSound}
              />
            </View>
          </View>
        </View>

        {Platform.OS === 'android' && (
          <View style={s.branchRow}>
            <View pointerEvents="none" style={s.branchStem} />
            <View style={s.branchContent}>
              <View style={s.branchDivider} />
              <View style={[s.branchItemRow, !jamaatActive && s.dim]}>
                <View pointerEvents="none" style={s.branchElbowWrap}>
                  <View style={s.branchElbow} />
                </View>
                <Tile icon={Vibrate} size="sm" />
                <View style={s.permissionText}>
                  <Text style={s.setting}>{t('reminderVibration')}</Text>
                  <Text style={s.sub}>
                    {noVibrator
                      ? t('noVibratorWarning')
                      : t('reminderVibrationDesc')}
                  </Text>
                </View>
                <NotificationSwitch
                  title={t('reminderVibration')}
                  hint={t('reminderVibrationDesc')}
                  disabled={!jamaatActive || noVibrator}
                  value={
                    jamaatActive && !noVibrator && alarmSettings.vibrationEnabled
                  }
                  onChange={toggleReminderVibration}
                />
              </View>
            </View>
          </View>
        )}

        {fallback ? null : Platform.OS === 'android' ? (
          <View style={s.branchRow}>
            <View pointerEvents="none" style={s.branchStem} />
            <View style={s.branchContent}>
              <View style={s.branchDivider} />
              <View style={[s.branchItemRow, !jamaatActive && s.dim]}>
                <View pointerEvents="none" style={s.branchElbowWrap}>
                  <View style={s.branchElbow} />
                </View>
                <Tile icon={BellRing} size="sm" />
                <View style={s.permissionText}>
                  <Text style={s.setting}>{t('silentModeAlarm')}</Text>
                  <Text style={s.sub}>{t('silentModeAlarmDesc')}</Text>
                  {alarmVolumeZero && (
                    <Text style={s.warning}>{t('alarmVolumeZeroWarning')}</Text>
                  )}
                  {dndActive && alarmSettings.silentModeAlarmEnabled && (
                    <Text style={s.warning}>{t('dndActiveWarning')}</Text>
                  )}
                </View>
                <NotificationSwitch
                  title={t('silentModeAlarm')}
                  hint={t('silentModeAlarmDesc')}
                  disabled={!jamaatActive || !alarmSettings.soundEnabled}
                  value={
                    jamaatActive &&
                    alarmSettings.soundEnabled &&
                    alarmSettings.silentModeAlarmEnabled
                  }
                  onChange={changeSilentModeAlarm}
                />
              </View>
            </View>
          </View>
        ) : iosCaps?.criticalAlertSupported && iosCaps.criticalAlertAuthorized ? (
          <View style={s.branchRow}>
            <View pointerEvents="none" style={s.branchStem} />
            <View style={s.branchContent}>
              <View style={s.branchDivider} />
              <View style={[s.branchItemRow, !jamaatActive && s.dim]}>
                <View pointerEvents="none" style={s.branchElbowWrap}>
                  <View style={s.branchElbow} />
                </View>
                <Tile icon={BellRing} size="sm" />
                <View style={s.permissionText}>
                  <Text style={s.setting}>{t('criticalAlerts')}</Text>
                  <Text style={s.sub}>{t('criticalAlertsDesc')}</Text>
                </View>
                <NotificationSwitch
                  title={t('criticalAlerts')}
                  hint={t('criticalAlertsDesc')}
                  disabled={!jamaatActive}
                  value={
                    jamaatActive &&
                    alarmSettings.criticalAlertsEnabled &&
                    !!iosCaps.criticalAlertAuthorized
                  }
                  onChange={toggleCriticalAlerts}
                />
              </View>
            </View>
          </View>
        ) : (
          <View style={s.branchRow}>
            <View pointerEvents="none" style={s.branchStem} />
            <View style={s.branchContent}>
              <View style={s.branchDivider} />
              <View style={s.branchItemRow}>
                <View pointerEvents="none" style={s.branchElbowWrap}>
                  <View style={s.branchElbow} />
                </View>
                <Tile icon={BellRing} size="sm" />
                <View style={s.permissionText}>
                  <Text style={s.setting}>{t('silentModeAlarm')}</Text>
                  <Text style={s.sub}>{t('iosSilentLimitation')}</Text>
                </View>
              </View>
            </View>
          </View>
        )}

        {!fallback && (
          <View style={s.branchRow}>
            <View pointerEvents="none" style={s.branchStem} />
            <View style={s.branchContent}>
              <View style={s.branchDivider} />
              <View style={[s.branchItemRowTop, !jamaatActive && s.dim]}>
                <View pointerEvents="none" style={s.branchElbowWrap}>
                  <View style={s.branchElbow} />
                </View>
                <Tile icon={Timer} size="sm" />
                <View style={s.permissionText}>
                  <Text style={s.setting}>{t('reminderDuration')}</Text>
                  <Text style={s.sub}>
                    {Platform.OS === 'ios'
                      ? t('reminderDurationIosNote')
                      : t('reminderDurationDesc')}
                  </Text>
                  <View style={s.options}>
                    {REMINDER_DURATIONS.map(sec => (
                      <OptionPill
                        key={sec}
                        label={t('durationSecondsUnit').replace('{n}', String(Platform.OS === 'ios' && sec === 30 ? 29 : sec))}
                        selected={alarmSettings.durationSeconds === sec}
                        onPress={() => {
                          if (jamaatActive) updateReminderDuration(sec);
                        }}
                        dark={dark}
                        colors={colors}
                        styles={s}
                        gradientId={`opt_dur_${sec}`}
                      />
                    ))}
                  </View>
                </View>
              </View>
            </View>
          </View>
        )}

        <View style={s.branchRow}>
          <View pointerEvents="none" style={s.branchStem} />
          <View style={s.branchContent}>
            <View style={s.branchDivider} />
            <View style={[s.branchItemRowTop, !jamaatActive && s.dim]}>
              <View pointerEvents="none" style={s.branchElbowWrap}>
                <View style={s.branchElbow} />
              </View>
              <Tile icon={Clock} size="sm" />
              <View style={s.permissionText}>
                <Text style={s.setting}>{t('remindBefore')}</Text>
                <Text style={s.sub}>{t('remindBeforeDesc')}</Text>
                <View style={s.options}>
                  {REMIND_BEFORE_OPTIONS.map(mins => (
                    <OptionPill
                      key={mins}
                      label={t('leadMinutesUnit').replace('{n}', String(mins))}
                      selected={alarmSettings.leadMinutes === mins}
                      onPress={() => {
                        if (jamaatActive) updateRemindBeforeMinutes(mins);
                      }}
                      dark={dark}
                      colors={colors}
                      styles={s}
                      gradientId={`opt_lead_${mins}`}
                    />
                  ))}
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={s.branchRow}>
          <View style={s.branchContent}>
            <View style={s.branchDivider} />
            <View style={s.branchItemRow}>
              <View pointerEvents="none" style={s.branchElbowWrap}>
                <View style={s.branchElbow} />
              </View>
              <Tile icon={Briefcase} size="sm" />
              <View style={s.permissionText}>
                <Text style={s.setting}>{t('journey')}</Text>
                <Text style={s.sub}>{t('travelSummary')}</Text>
              </View>
              <NotificationSwitch
                title={t('journey')}
                hint={t('travelSummary')}
                disabled={!masterActive}
                value={masterActive && !!settings.journeyMonitoring}
                onChange={changeTravel}
              />
            </View>
          </View>
        </View>
      </View>

      {Platform.OS === 'android' &&
        notificationPermission === 'exact-alarm' &&
        settings.notificationsEnabled && (
          <Text style={s.noteHint}>{t('exactAlarmFallbackWarning')}</Text>
        )}

      {batteryRestricted && jamaatActive && (
        <View style={s.hintBar}>
          <Text style={[s.sub, { flex: 1 }]}>{t('batteryOptWarning')}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => openBatteryOptimizationSettings()}
          >
            <Text style={s.actionLink}>{t('openBatterySettings')}</Text>
          </Pressable>
        </View>
      )}

      {__DEV__ && (
        <View style={s.devBox}>
          <View style={s.devRow}>
            <View style={s.permissionText}>
              <Text style={s.setting}>{t('testReminder')}</Text>
              <Text style={s.sub}>{t('testReminderDesc')}</Text>
            </View>
            <View style={s.devButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('testReminder')}
                disabled={testBusy || !jamaatActive || fallback}
                onPress={handleTestReminder}
                style={({ pressed }) => [
                  s.option,
                  s.selected,
                  pressed && s.pressed,
                ]}
              >
                <Text style={s.selectedText}>{t('testReminder')}</Text>
              </Pressable>
              {Platform.OS === 'android' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('stopActiveReminder')}
                  onPress={handleStopReminder}
                  style={({ pressed }) => [s.option, pressed && s.pressed]}
                >
                  <Text style={s.optionText}>{t('stopActiveReminder')}</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: Palette, dark: boolean, screenBg: string) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: screenBg,
    },
    ltr: {
      direction: 'ltr',
      paddingBottom: 24,
    },
    rtl: {
      direction: 'rtl',
      paddingBottom: 24,
    },
    header: {
      paddingHorizontal: 20,
      paddingBottom: 22,
      minHeight: 142,
      justifyContent: 'flex-end',
      overflow: 'hidden',
      position: 'relative',
    },
    headerBgWrap: {
      ...StyleSheet.absoluteFill,
      overflow: 'hidden',
    },
    headerBgImage: {
      width: '100%',
      height: '100%',
    },
    flipHorizontal: {
      transform: [{ scaleX: -1 }],
    },
    title: {
      fontFamily: SERIF_FONT,
      fontSize: dark ? 31 : 33,
      fontWeight: '700',
      color: dark ? '#F7F9F8' : '#084B31',
      letterSpacing: 0.2,
    },
    subtitle: {
      fontSize: 13.5,
      color: dark ? '#D4DDD8' : '#242926',
      marginTop: 4,
    },
    body: {
      paddingHorizontal: 16,
    },
    profileCard: {
      paddingHorizontal: 16,
      paddingVertical: 15,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: dark ? 'rgba(216, 178, 90, 0.72)' : '#DEC687',
      backgroundColor: dark ? '#0A110E' : '#FAF4E6',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      position: 'relative',
      overflow: 'visible',
      shadowColor: dark ? '#D4AF5A' : '#B5964A',
      shadowOffset: { width: 0, height: dark ? 0 : 3 },
      shadowOpacity: dark ? 0.22 : 0.14,
      shadowRadius: dark ? 10 : 10,
      elevation: 3,
    },
    profileBgClip: {
      ...StyleSheet.absoluteFill,
      borderRadius: 19,
      overflow: 'hidden',
    },
    avatar: {
      width: 50,
      height: 50,
      borderRadius: 14,
      backgroundColor: dark ? '#06402B' : '#05442C',
      borderWidth: 1,
      borderColor: dark ? 'rgba(42, 168, 118, 0.55)' : '#C8AE63',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    avatarFillClip: {
      ...StyleSheet.absoluteFill,
    },
    avatarText: {
      fontSize: 22,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    user: {
      fontSize: 17,
      fontWeight: '700',
      color: dark ? '#F7F9F8' : '#141916',
    },
    sub: {
      fontSize: 12.5,
      lineHeight: 16.5,
      color: dark ? '#C4CCC8' : '#5B615C',
      marginTop: 2,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginTop: 22,
      marginBottom: 14,
      paddingHorizontal: 2,
    },
    heading: {
      fontFamily: SERIF_FONT,
      fontSize: dark ? 19 : 20,
      fontWeight: '700',
      color: dark ? '#F7F9F8' : '#084B31',
      letterSpacing: 0.15,
    },
    headingLineWrap: {
      flex: 1,
      height: 2,
      justifyContent: 'center',
      marginStart: 4,
    },
    prefCard: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: dark
        ? 'rgba(182, 206, 194, 0.16)'
        : '#ECE2CE',
      backgroundColor: dark ? '#0A0D0C' : '#FFFCF5',
      paddingHorizontal: 14,
      paddingVertical: 14,
      marginBottom: 12,
      shadowColor: '#8B7344',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: dark ? 0 : 0.06,
      shadowRadius: 8,
      elevation: dark ? 0 : 1,
    },
    notifCard: {
      position: 'relative',
      overflow: 'visible',
      marginBottom: 6,
    },
    notifGlow: {
      position: 'absolute',
      left: 22,
      right: 22,
      bottom: -1,
      height: 2,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
    },
    permissionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    permissionText: {
      flex: 1,
      minWidth: 0,
    },
    setting: {
      fontSize: 15,
      fontWeight: '700',
      color: dark ? '#F4F7F5' : colors.text,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 999,
      borderWidth: 1,
      flexShrink: 0,
    },
    statusPillOn: {
      backgroundColor: dark ? '#082118' : '#E5F7EE',
      borderColor: dark ? 'rgba(53, 246, 189, 0.28)' : '#B2DFC8',
    },
    statusPillOff: {
      backgroundColor: dark ? '#161918' : colors.subtle,
      borderColor: dark ? 'rgba(196, 199, 202, 0.22)' : colors.border,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    enabled: {
      backgroundColor: dark ? '#20E59D' : '#16BA75',
    },
    disabled: {
      backgroundColor: dark ? '#6E7773' : colors.inactive,
    },
    statusPillText: {
      fontSize: 12,
      fontWeight: '600',
    },
    statusTextOn: {
      color: dark ? '#E8F7F0' : '#0B4630',
    },
    statusTextOff: {
      color: dark ? '#C4C7CA' : colors.muted,
    },
    options: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 9,
      marginTop: 11,
    },
    option: {
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: dark ? 'rgba(200, 215, 207, 0.16)' : '#E4DBC6',
      backgroundColor: dark ? '#141917' : '#FBF6EA',
      overflow: 'hidden',
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionFillClip: {
      ...StyleSheet.absoluteFill,
      borderRadius: 999,
      overflow: 'hidden',
    },
    optionText: {
      fontSize: 13,
      fontWeight: '600',
      color: dark ? '#E4ECE8' : '#1E2420',
    },
    selected: {
      backgroundColor: dark ? '#063B27' : '#05442C',
      borderColor: dark ? '#C7AC57' : '#C8AE63',
      shadowColor: dark ? '#2EE69D' : '#065536',
      shadowOffset: { width: 0, height: dark ? 0 : 2 },
      shadowOpacity: dark ? 0.35 : 0.18,
      shadowRadius: 6,
      elevation: 2,
    },
    selectedText: {
      color: '#FFFFFF',
      fontWeight: '700',
    },
    branchList: {
      marginTop: 0,
    },
    branchRow: {
      flexDirection: 'row',
      position: 'relative',
    },
    branchStem: {
      position: 'absolute',
      start: 20,
      top: -4,
      bottom: 0,
      width: 1.5,
      backgroundColor: dark ? '#288C61' : '#247D59',
    },
    branchItemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      position: 'relative',
    },
    branchItemRowTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      position: 'relative',
    },
    actionLink: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
      marginTop: 5,
    },
    noteHint: {
      fontSize: 11,
      lineHeight: 16,
      color: colors.warningText,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: dark ? 'rgba(182, 206, 194, 0.14)' : colors.border,
    },
    hintBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: dark ? 'rgba(182, 206, 194, 0.14)' : colors.border,
    },
    devBox: {
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.warningBorder,
    },
    devRow: {
      gap: 10,
    },
    devButtons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    branchElbowWrap: {
      position: 'absolute',
      start: -20,
      top: -25,
      bottom: '50%',
      width: 21,
      justifyContent: 'flex-end',
    },
    branchElbow: {
      width: '100%',
      height: '100%',
      borderStartWidth: 1.5,
      borderBottomWidth: 1.5,
      borderBottomStartRadius: 10,
      borderColor: dark ? '#288C61' : '#247D59',
    },
    branchElbowFirst: {
      borderColor: dark ? '#6EA85B' : '#247D59',
    },
    branchContent: {
      flex: 1,
      marginStart: 40,
      paddingTop: 12,
    },
    branchDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: dark ? 'rgba(182, 206, 194, 0.14)' : '#EAE1CE',
      marginBottom: 12,
    },
    dim: {
      opacity: 0.48,
    },
    warning: {
      fontSize: 12,
      color: colors.warningText,
      marginTop: 4,
    },
    pressed: {
      opacity: 0.78,
    },
    logoutCard: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: dark
        ? 'rgba(255, 164, 156, 0.24)'
        : 'rgba(163, 58, 50, 0.22)',
      backgroundColor: dark ? '#140E0E' : '#FFF7F6',
      paddingHorizontal: 14,
      paddingVertical: 14,
      marginTop: 18,
    },
    logoutTile: {
      width: 42,
      height: 42,
      borderRadius: 13,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: dark
        ? 'rgba(255, 164, 156, 0.1)'
        : 'rgba(163, 58, 50, 0.08)',
      borderColor: dark
        ? 'rgba(255, 164, 156, 0.24)'
        : 'rgba(163, 58, 50, 0.2)',
    },
    logoutText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.danger,
    },
  });
