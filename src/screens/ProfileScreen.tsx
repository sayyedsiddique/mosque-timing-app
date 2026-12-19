import React from 'react';
import {
  Alert,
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
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Globe,
  MapPin,
  Moon,
  Orbit,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';

const profileHeaderBg = require('../assets/profile-header-bg.jpg');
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
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const tileStyle = React.useMemo(
    () =>
      StyleSheet.create({
        box: {
          width: size === 'sm' ? 36 : 42,
          height: size === 'sm' ? 36 : 42,
          borderRadius: size === 'sm' ? 11 : 12,
          borderWidth: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: dark ? '#081C15' : colors.softGreen,
          borderColor: dark ? 'rgba(46, 138, 98, 0.42)' : colors.greenBorder,
        },
      }),
    [colors.greenBorder, colors.softGreen, dark, size],
  );
  const iconSize = size === 'sm' ? 18 : 20;
  return (
    <View style={tileStyle.box}>
      <Icon
        size={iconSize}
        strokeWidth={1.75}
        color={dark ? '#F6C853' : colors.primary}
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
      {selected && dark && (
        <View pointerEvents="none" style={styles.optionFillClip}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#0C6B46" />
                <Stop offset="0.55" stopColor="#05422B" />
                <Stop offset="1" stopColor="#03291A" />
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
  const screenBg = dark ? '#000000' : colors.background;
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
  const isRtl = settings.language === 'ur' || I18nManager.isRTL;
  const Chevron = isRtl ? ChevronLeft : ChevronRight;
  const headerTopPadding = Math.max(insets.top + 18, 32);

  return (
    <View style={s.screen}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentContainerStyle={settings.language === 'ur' ? s.rtl : s.ltr}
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
              <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                  <LinearGradient
                    id="profileHeaderLight"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <Stop offset="0" stopColor="#DCF0E6" />
                    <Stop offset="1" stopColor={screenBg} />
                  </LinearGradient>
                </Defs>
                <Rect
                  width="100%"
                  height="100%"
                  fill="url(#profileHeaderLight)"
                />
              </Svg>
              <View style={s.lightMosque}>
                <Svg width={132} height={88} viewBox="0 0 105 70">
                  <Path
                    fill={colors.primary}
                    d="M48 5a6 6 0 1 0 7 7A7 7 0 1 1 48 5M47 17h2v8c9 11 32 12 32 36v9H15v-9c0-24 23-25 32-36ZM89 70V34h-2v-4h2V20h-2q0-6 6-11V3h1v6q6 5 6 11h-2v10h2v4h-2v36Z"
                  />
                </Svg>
              </View>
            </View>
          )}
          <Text accessibilityRole="header" style={s.title}>
            {t('profile')}
          </Text>
          <Text style={s.subtitle}>{t('profileSubtitle')}</Text>
        </View>

        <View style={s.body}>
          <View style={s.profileCard}>
            {dark && (
              <>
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
                <GoldShimmerLine position="top" id="profileTopShimmer" />
                <GoldShimmerLine position="bottom" id="profileBottomShimmer" />
              </>
            )}

            <View style={s.avatar}>
              {dark && (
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
                        <Stop offset="1" stopColor="#032A1B" />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      width="100%"
                      height="100%"
                      fill="url(#avatarEmerald)"
                    />
                  </Svg>
                </View>
              )}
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
              color={dark ? '#F5F7F5' : colors.muted}
            />
          </View>

          <View style={s.sectionHeader}>
            <Settings
              size={19}
              strokeWidth={1.85}
              color={dark ? '#F6C853' : colors.primary}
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
                      stopColor={dark ? '#D9B85B' : colors.greenBorder}
                      stopOpacity={dark ? 0.5 : 0.9}
                    />
                    <Stop
                      offset="0.48"
                      stopColor={dark ? '#28D994' : colors.greenBorder}
                      stopOpacity={dark ? 0.85 : 0.5}
                    />
                    <Stop
                      offset="1"
                      stopColor={dark ? '#0D4730' : colors.border}
                      stopOpacity={0}
                    />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height={1.5} fill="url(#preferencesRule)" />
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

          <PreferenceOptionGroup
            icon={Globe}
            title={t('language')}
            description={t('languageDesc')}
            options={['en', 'hi', 'ur'] as const}
            value={settings.language}
            label={id => STRINGS[id].nativeLanguage}
            onChange={updateLanguage}
            groupKey="lang"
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
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  return (
    <Switch
      accessibilityLabel={title}
      accessibilityHint={hint}
      disabled={disabled}
      value={value}
      onValueChange={onChange}
      thumbColor="#FFFFFF"
      ios_backgroundColor={dark ? '#4B524E' : colors.inactive}
      trackColor={{
        true: dark ? '#0D8A5A' : colors.filled,
        false: dark ? '#4B524E' : colors.inactive,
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
  const masterStatus =
    settings.notificationsEnabled && !active
      ? t('reminderPermission-' + notificationPermission)
      : undefined;

  return (
    <View style={[s.prefCard, s.notifCard]}>
      {dark && (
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
                <Stop offset="0" stopColor="#1DB579" stopOpacity={0} />
                <Stop offset="0.35" stopColor="#1DB579" stopOpacity={0.28} />
                <Stop offset="0.5" stopColor="#4AF3B6" stopOpacity={0.85} />
                <Stop offset="0.65" stopColor="#1DB579" stopOpacity={0.28} />
                <Stop offset="1" stopColor="#1DB579" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={2} fill="url(#notifBottomGlow)" />
          </Svg>
        </View>
      )}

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
        </View>
        <NotificationSwitch
          title={t('notificationHeading')}
          hint={masterStatus ?? t('notificationInfo')}
          disabled={notificationPermission === 'checking'}
          value={active}
          onChange={enabled => {
            if (enabled && settings.notificationsEnabled && !active) {
              return manageNotificationPermission();
            }
            toggleNotifications(enabled);
          }}
        />
      </View>

      <View style={[s.branchList, !active && s.dim]}>
        <View style={s.branchRow}>
          <View pointerEvents="none" style={s.branchStem} />
          <View style={s.branchContent}>
            <View style={s.branchDivider} />
            <View style={s.branchItemRow}>
              <View pointerEvents="none" style={s.branchElbowWrap}>
                <View style={[s.branchElbow, s.branchElbowFirst]} />
              </View>
              <Tile icon={Users} size="sm" />
              <View style={s.permissionText}>
                <Text style={s.setting}>{t('reminders')}</Text>
                <Text style={s.sub}>{t('jamaatInfo')}</Text>
              </View>
              <NotificationSwitch
                title={t('reminders')}
                hint={t('jamaatInfo')}
                disabled={!active}
                value={active && settings.jamaatEnabled !== false}
                onChange={toggleJamaat}
              />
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
                disabled={!active}
                value={active && !!settings.journeyMonitoring}
                onChange={changeTravel}
              />
            </View>
          </View>
        </View>
      </View>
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
      minHeight: 132,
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
    lightMosque: {
      position: 'absolute',
      end: 8,
      bottom: 0,
      opacity: 0.16,
    },
    title: {
      fontFamily: SERIF_FONT,
      fontSize: 30,
      fontWeight: '700',
      color: dark ? '#F7F9F8' : colors.text,
      letterSpacing: 0.2,
    },
    subtitle: {
      fontSize: 13,
      color: dark ? '#D4DDD8' : colors.muted,
      marginTop: 5,
    },
    body: {
      paddingHorizontal: 16,
    },
    profileCard: {
      paddingHorizontal: 16,
      paddingVertical: 15,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: dark ? 'rgba(216, 178, 90, 0.72)' : colors.greenBorder,
      backgroundColor: dark ? '#0A110E' : colors.surface,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      position: 'relative',
      overflow: 'visible',
      shadowColor: dark ? '#D4AF5A' : '#087F5B',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: dark ? 0.22 : 0.06,
      shadowRadius: 10,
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
      backgroundColor: dark ? '#06402B' : colors.filled,
      borderWidth: 1,
      borderColor: dark ? 'rgba(42, 168, 118, 0.55)' : colors.primaryDark,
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
      color: dark ? '#F7F9F8' : colors.text,
    },
    sub: {
      fontSize: 12,
      lineHeight: 16,
      color: dark ? '#C4CCC8' : colors.muted,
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
      fontSize: 19,
      fontWeight: '700',
      color: dark ? '#F7F9F8' : colors.text,
      letterSpacing: 0.15,
    },
    headingLineWrap: {
      flex: 1,
      height: 2,
      justifyContent: 'center',
      marginStart: 4,
    },
    prefCard: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: dark ? 'rgba(182, 206, 194, 0.16)' : colors.border,
      backgroundColor: dark ? '#0A0D0C' : colors.surface,
      paddingHorizontal: 14,
      paddingVertical: 14,
      marginBottom: 12,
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
      backgroundColor: dark ? '#082118' : colors.softGreen,
      borderColor: dark ? 'rgba(53, 246, 189, 0.28)' : colors.greenBorder,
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
      backgroundColor: dark ? '#20E59D' : colors.primary,
    },
    disabled: {
      backgroundColor: dark ? '#6E7773' : colors.inactive,
    },
    statusPillText: {
      fontSize: 12,
      fontWeight: '600',
    },
    statusTextOn: {
      color: dark ? '#E8F7F0' : colors.primaryDark,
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
      borderColor: dark ? 'rgba(200, 215, 207, 0.16)' : colors.border,
      backgroundColor: dark ? '#141917' : colors.subtle,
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
      color: dark ? '#E4ECE8' : colors.text,
    },
    selected: {
      backgroundColor: dark ? '#063B27' : colors.filled,
      borderColor: dark ? '#C7AC57' : colors.primaryDark,
      shadowColor: dark ? '#2EE69D' : colors.primary,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: dark ? 0.35 : 0.12,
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
      backgroundColor: dark ? '#288C61' : colors.greenBorder,
    },
    branchItemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      position: 'relative',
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
      borderColor: dark ? '#288C61' : colors.greenBorder,
    },
    branchElbowFirst: {
      borderColor: dark ? '#6EA85B' : colors.greenBorder,
    },
    branchContent: {
      flex: 1,
      marginStart: 40,
      paddingTop: 12,
    },
    branchDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: dark ? 'rgba(182, 206, 194, 0.14)' : colors.border,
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
  });
