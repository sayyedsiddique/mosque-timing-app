import { NextJamaatCard } from '../components/home/NextJamaatCard';
import { CityPrayerTimings } from '../components/prayerTimings';
import { useCityPrayerTimings } from '../hooks/useCityPrayerTimings';
import { useJamaatClock } from '../hooks/useJamaatClock';
import { useSmartUpcomingJamaat } from '../hooks/useSmartUpcomingJamaat';
import { currentTimingKey } from '../utils/prayerTimingUtils';
import { toPrayerPeriodMap } from '../utils/smartUpcomingJamaat';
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
import { LocationPickerModal } from '../components/LocationPickerModal';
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
    favorites,
    settings,
    toggleFavorite,
    updateRadius,
    coordinates,
    liveCoordinates = coordinates,
    manualLocation = null,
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
  const cityTimings = useCityPrayerTimings({
    cityName: location?.city,
    locationLabel: location?.address,
  });
  const prayerPeriods = React.useMemo(
    () => toPrayerPeriodMap(cityTimings.record),
    [cityTimings.record],
  );
  const [focusNow, setFocusNow] = useState<Date | null>(null);
  useEffect(() => {
    const unsubscribe = navigation.addListener?.('focus', () => {
      setFocusNow(new Date());
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [navigation]);
  const clockNow =
    focusNow && focusNow.getTime() > now.getTime() ? focusNow : now;
  const next = useSmartUpcomingJamaat(nearby, clockNow, prayerPeriods);

  const [expanded, setExpanded] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [tab, setTab] = useState<HomeTab>('nearby');
  const ramazanConfig = getRamazanConfig();
  const showTabSelector = ramazanConfig.showHomeTabs && ramazanConfig.isEnabled;
  const showRamazan = showTabSelector && tab === 'ramazan';
  const ramazanOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!showTabSelector) setTab('nearby');
  }, [showTabSelector]);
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
    manualLocation?.name ||
    location?.address ||
    t(isFindingAddress ? 'findingAddress' : 'addressUnavailable');

  const header = (
    <View style={s.heroHeader}>
      {dark && (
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
      )}

      <View style={[s.headerContent, { paddingTop: headerTopPadding }]}>
        <View style={s.headerRow}>
          <View style={s.headerText}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={s.greeting}>
              {t('greeting')} 👋
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Select location, ${addressLabel}`}
              onPress={() => setLocationPickerOpen(true)}
              style={({ pressed }) => [s.location, pressed && s.pressed]}
            >
              <MapPin
                size={14}
                color={dark ? '#031810' : '#FFFFFF'}
                fill={dark ? '#E8EEEA' : '#14825A'}
                strokeWidth={1.6}
              />
              <Text numberOfLines={1} style={s.locText}>
                {addressLabel}
              </Text>
              <ChevronDown
                size={14}
                color={dark ? '#DCE5DF' : '#1D2C26'}
                strokeWidth={2}
              />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('notifications')}
            onPress={() => navigation.navigate('Notifications')}
            style={({ pressed }) => [s.alertsButton, pressed && s.pressed]}
          >
            <Bell
              size={22}
              color={dark ? '#F2F6F3' : '#0E261E'}
              strokeWidth={1.8}
            />
            {settings.notificationsEnabled && (
              <View pointerEvents="none" style={s.bellDot} />
            )}
          </Pressable>
        </View>

        {showTabSelector && (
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

      {dark ? (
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
      ) : (
        <View style={s.headerSpacerLight} />
      )}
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
              <NextJamaatCard
                next={next}
                t={t}
                onPress={mosque =>
                  navigation.navigate('MosqueDetails', {
                    mosqueDetails: mosque,
                  })
                }
              />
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
                        <ArrowUp
                          size={15}
                          color={dark ? colors.warning : '#8F620E'}
                        />
                      ) : (
                        <ArrowRight
                          size={15}
                          color={dark ? colors.warning : '#8F620E'}
                        />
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
              <CityPrayerTimings
                cityName={location?.city}
                locationLabel={location?.address}
                timingsState={cityTimings}
                activeKey={currentTimingKey(cityTimings.record, clockNow)}
              />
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
      <LocationPickerModal
        visible={locationPickerOpen}
        language={language}
        liveCoordinates={liveCoordinates ?? null}
        liveAddress={manualLocation ? undefined : location?.address}
        onClose={() => setLocationPickerOpen(false)}
        onSelectLocation={selectedLoc => {
          setLocationPickerOpen(false);
          navigation.navigate('ConfirmLocation', {
            initialLocation: selectedLoc,
          });
        }}
        onUseCurrentLocation={() => {
          setLocationPickerOpen(false);
          const target = liveCoordinates ?? coordinates;
          if (!target) {
            refetchAddress();
            refetch();
            return;
          }
          navigation.navigate('ConfirmLocation', {
            initialLocation: {
              latitude: target.latitude,
              longitude: target.longitude,
              name:
                (!manualLocation && location?.address?.split(',')[0]?.trim()) ||
                'Current location',
              address: (!manualLocation && location?.address) || '',
            },
          });
        }}
      />
    </View>
  );
}

const createStyles = (colors: Palette, dark: boolean, screenBg: string) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: screenBg,
    },
    heroHeader: {
      backgroundColor: dark ? '#010F0A' : screenBg,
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
      fontSize: dark ? 25 : 26,
      fontWeight: '700',
      color: dark ? '#F5F7F5' : '#08291E',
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
      fontSize: dark ? 12 : 12.5,
      fontWeight: '500',
      color: dark ? '#DCE5DF' : '#1E2C26',
    },
    alertsButton: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: dark ? 'rgba(13, 46, 34, 0.78)' : '#FFFCF5',
      borderWidth: 1,
      borderColor: dark ? 'rgba(170, 200, 180, 0.28)' : '#DEC687',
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
      backgroundColor: dark ? '#F6C853' : '#E8B038',
      shadowColor: '#F6C853',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: dark ? 0.95 : 0.45,
      shadowRadius: 4,
      elevation: dark ? 4 : 2,
    },
    selectorWrap: {
      marginTop: 14,
    },
    headerBottomFade: {
      height: 14,
      width: '100%',
    },
    headerSpacerLight: {
      height: 10,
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
      backgroundColor: dark ? colors.softGreen : '#D9EEE3',
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      flex: 1,
      fontSize: dark ? 15 : 15.5,
      fontWeight: '700',
      color: dark ? colors.text : '#0B2219',
    },
    more: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    moreText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: dark ? colors.warning : '#8F620E',
    },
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
