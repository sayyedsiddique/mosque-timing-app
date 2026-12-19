import { NextJamaatCard } from '../components/home/NextJamaatCard';
import { nearestJamaat } from '../utils/nextJamaat';
import { useJamaatClock } from '../hooks/useJamaatClock';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  ArrowUp,
  Bell,
  ChevronDown,
  MapPin,
} from 'lucide-react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { Card, Button } from '../components/ui';
import {
  EmptyState,
  ErrorState,
  MosqueSkeleton,
  OfflineState,
} from '../components/states';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import {
  HomeTabSelector,
  type HomeTab,
} from '../components/home/HomeTabSelector';
import { getRamazanConfig } from '../services/ramazanService';
import { RamazanScreen } from './ramazan/RamazanScreen';
import { NearbyMosqueCard } from '../components/home/NearbyMosqueCard';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';
import { useNearbyMosques } from '../hooks/useNearbyMosques';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getLocationDetails } from '../services/reverseGeocoding';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList, TabParamList } from '../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function HomeScreen({ navigation }: Props) {
  const { colors, mode } = useAppTheme();
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const screenBg = mode === 'dark' ? '#000000' : colors.background;
  const s = React.useMemo(
    () => createStyles(colors, screenBg),
    [colors, screenBg],
  );

  const {
    favorites,
    settings,
    toggleFavorite,
    updateRadius,
    coordinates,
    travelling,
    arrival,
  } = useApp();
  const now = useJamaatClock();
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const { latitude, longitude } = coordinates ?? {};
  const { language, radiusKm } = settings;
  const {
    data: location,
    isFetching: isFindingAddress,
    refetch: refetchAddress,
  } = useQuery({
    queryKey: ['locationAddress', latitude, longitude, language],
    queryFn: () => {
      if (latitude === undefined || longitude === undefined) return null;
      return getLocationDetails(latitude, longitude, language);
    },
    enabled: Number.isFinite(latitude) && Number.isFinite(longitude),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const {
    data: nearby = [],
    isLoading,
    isRefetching,
    refetch,
    isError,
  } = useNearbyMosques(coordinates, radiusKm);
  const { isOffline, checkConnection } = useNetworkStatus(() => {
    if (coordinates && !isRefetching) {
      refetch().catch(() => {});
      refetchAddress().catch(() => {});
    }
  });
  const nextRadius = [1, 2, 3, 5].find(r => r > radiusKm);
  const handleRetryNearby = React.useCallback(async () => {
    const online = await checkConnection();
    if (online && coordinates) {
      await refetch();
      refetchAddress().catch(() => {});
    }
  }, [checkConnection, coordinates, refetch, refetchAddress]);
  const next = React.useMemo(() => nearestJamaat(nearby, now), [nearby, now]);

  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<HomeTab>('nearby');
  const ramazanConfig = getRamazanConfig();
  const showRamazan = ramazanConfig.isEnabled && tab === 'ramazan';
  const ramazanOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ramazanConfig.isEnabled) setTab('nearby');
  }, [ramazanConfig.isEnabled]);
  useEffect(() => {
    if (!showRamazan) {
      ramazanOpacity.setValue(0);
      return;
    }
    ramazanOpacity.setValue(0);
    const fade = Animated.timing(ramazanOpacity, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [ramazanOpacity, showRamazan]);

  const headerTopPadding = Math.max(insets.top + 12, 20);
  const addressLabel =
    location?.address ??
    t(isFindingAddress ? 'findingAddress' : 'addressUnavailable');

  const header = (
    <View style={s.heroHeader}>
      <View pointerEvents="none" style={s.heroSky}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id="headerEmeraldGlow"
              cx="50%"
              cy="0%"
              rx="75%"
              ry="95%"
            >
              <Stop offset="0" stopColor="#062B1E" />
              <Stop offset="0.6" stopColor="#021911" />
              <Stop offset="1" stopColor="#010F0A" />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#headerEmeraldGlow)" />
        </Svg>
      </View>

      <View style={[s.headerContent, { paddingTop: headerTopPadding }]}>
        <View style={s.headerRow}>
          <View style={s.headerText}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={s.greeting}>
              {t('greeting')} 👋
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (coordinates) {
                  refetchAddress();
                  refetch();
                }
              }}
              style={({ pressed }) => [s.location, pressed && s.pressed]}
            >
              <MapPin
                size={13}
                color="#031810"
                fill="#E8EEEA"
                strokeWidth={1.6}
              />
              <Text numberOfLines={1} style={s.locText}>
                {addressLabel}
              </Text>
              <ChevronDown size={13} color="#DCE5DF" strokeWidth={2} />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('notifications')}
            onPress={() => navigation.navigate('Notifications')}
            style={({ pressed }) => [s.alertsButton, pressed && s.pressed]}
          >
            <Bell size={21} color="#F2F6F3" strokeWidth={1.8} />
            {settings.notificationsEnabled && (
              <View pointerEvents="none" style={s.bellDot} />
            )}
          </Pressable>
        </View>

        {ramazanConfig.isEnabled && (
          <View style={s.selectorWrap}>
            <HomeTabSelector
              value={tab}
              onChange={setTab}
              labels={{
                nearby: t('ramazanNearby'),
                ramazan: t('ramazanSpecial'),
              }}
            />
          </View>
        )}
      </View>

      <View pointerEvents="none" style={s.headerBottomFade}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="heroBottomFade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#010F0A" stopOpacity={1} />
              <Stop offset="0.65" stopColor="#010A07" stopOpacity={0.92} />
              <Stop offset="1" stopColor={screenBg} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#heroBottomFade)" />
        </Svg>
      </View>
    </View>
  );

  return (
    <View style={s.screen}>
      {header}
      <View style={s.body}>
        <View style={s.panel}>
          <View
            style={s.panel}
            pointerEvents={showRamazan ? 'none' : 'auto'}
            accessibilityElementsHidden={showRamazan}
            importantForAccessibility={
              showRamazan ? 'no-hide-descendants' : 'auto'
            }
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.scrollContent}
              refreshControl={
                <RefreshControl
                  refreshing={isRefetching || !!arrival?.checking}
                  onRefresh={() => {
                    if (travelling) arrival.check();
                    if (coordinates) refetch();
                    if (coordinates) refetchAddress();
                  }}
                  tintColor={colors.primary}
                />
              }
            >
              <NextJamaatCard next={next} t={t} />
              <View style={s.section}>
                <View style={s.pin}>
                  <MapPin size={18} color={colors.primary} />
                </View>
                <Text style={s.title}>
                  {t('nearby')} · {t('within')} {settings.radiusKm} KM
                </Text>
                {nearby.length > 3 &&
                  !(isOffline && !nearby.length) &&
                  !(isError && !nearby.length) &&
                  !(travelling && !coordinates) && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                      hitSlop={8}
                      style={s.more}
                      onPress={() => setExpanded(value => !value)}
                    >
                      <Text style={s.moreText}>
                        {t(expanded ? 'showLess' : 'viewAll')}
                      </Text>
                      {expanded ? (
                        <ArrowUp size={15} color={colors.warning} />
                      ) : (
                        <ArrowRight size={15} color={colors.warning} />
                      )}
                    </Pressable>
                  )}
              </View>
              {travelling && (
                <Card style={s.arrival}>
                  <Text style={s.arrivalTitle}>{t('travelling')}</Text>
                  <Text style={s.arrivalInfo}>
                    {t(arrival.failed ? 'arrivalFailed' : 'arrivalHelp')}
                  </Text>
                  <Button
                    disabled={arrival.checking}
                    title={t(arrival.checking ? 'arrivalChecking' : 'arrived')}
                    onPress={() => arrival.check(true)}
                  />
                </Card>
              )}
              {travelling && !coordinates ? null : isLoading ? (
                <MosqueSkeleton count={3} />
              ) : isOffline && !nearby.length ? (
                <OfflineState
                  retrying={isRefetching}
                  onRetry={handleRetryNearby}
                />
              ) : isError && !nearby.length ? (
                <ErrorState
                  title={t('stateErrorNearbyTitle')}
                  retrying={isRefetching}
                  onRetry={handleRetryNearby}
                />
              ) : !nearby.length ? (
                <EmptyState
                  actionLabel={nextRadius ? t('stateEmptyAction') : undefined}
                  onAction={
                    nextRadius ? () => updateRadius(nextRadius) : undefined
                  }
                />
              ) : (
                <>
                  {isOffline && (
                    <OfflineState
                      variant="banner"
                      retrying={isRefetching}
                      onRetry={handleRetryNearby}
                    />
                  )}
                  {(expanded ? nearby : nearby.slice(0, 3)).map(m => (
                    <NearbyMosqueCard
                      key={m.placeId}
                      mosque={m}
                      now={now}
                      favorite={favorites.includes(m.placeId)}
                      onToggle={() => toggleFavorite(m.placeId)}
                      onPress={() =>
                        navigation.navigate('MosqueDetails', {
                          mosqueDetails: m,
                        })
                      }
                      t={t}
                    />
                  ))}
                </>
              )}
            </ScrollView>
          </View>
          {showRamazan && (
            <Animated.View
              style={[s.ramazanPanel, { opacity: ramazanOpacity }]}
            >
              <RamazanScreen
                config={ramazanConfig}
                coordinates={coordinates ?? undefined}
                city={location?.city}
                mosques={nearby}
                onMosque={mosque =>
                  navigation.navigate('MosqueDetails', {
                    mosqueDetails: mosque,
                  })
                }
                onDirections={destination =>
                  navigation.navigate('MosqueNavigation', {
                    destination,
                    origin: coordinates ?? null,
                  })
                }
              />
            </Animated.View>
          )}
        </View>
      </View>
    </View>
  );
}

const createStyles = (colors: Palette, screenBg: string) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: screenBg,
    },
    heroHeader: {
      backgroundColor: '#010F0A',
      overflow: 'visible',
    },
    heroSky: {
      ...StyleSheet.absoluteFill,
    },
    headerContent: {
      paddingHorizontal: 16,
      paddingBottom: 2,
      zIndex: 2,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    headerText: {
      flex: 1,
      marginEnd: 12,
    },
    greeting: {
      fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
      fontSize: 25,
      fontWeight: '700',
      color: '#F5F7F5',
      letterSpacing: 0.1,
    },
    location: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      marginTop: 6,
    },
    locText: {
      flexShrink: 1,
      fontSize: 12,
      fontWeight: '500',
      color: '#DCE5DF',
    },
    alertsButton: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: 'rgba(13, 46, 34, 0.78)',
      borderWidth: 1,
      borderColor: 'rgba(170, 200, 180, 0.28)',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    bellDot: {
      position: 'absolute',
      top: -2,
      right: -2,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#F6C853',
      shadowColor: '#F6C853',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.95,
      shadowRadius: 4,
      elevation: 4,
    },
    selectorWrap: {
      marginTop: 14,
    },
    headerBottomFade: {
      height: 14,
      width: '100%',
    },
    body: {
      flex: 1,
      paddingHorizontal: 16,
    },
    scrollContent: {
      paddingTop: 2,
      paddingBottom: 16,
    },
    section: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 18,
      marginBottom: 11,
    },
    pin: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.softGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
    more: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    moreText: { fontSize: 12, fontWeight: '600', color: colors.warning },
    arrival: { gap: 10, marginBottom: 12 },
    arrivalTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
    arrivalInfo: { color: colors.muted, fontSize: 13 },
    panel: { flex: 1 },
    ramazanPanel: {
      ...StyleSheet.absoluteFill,
      backgroundColor: screenBg,
    },
    pressed: { opacity: 0.75 },
  });
