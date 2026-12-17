import { nearestJamaat } from '../utils/nextJamaat';
import { useJamaatClock } from '../hooks/useJamaatClock';
import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  RefreshControl,
  Pressable,
} from 'react-native';
import { Bell, MapPin, Clock3 } from 'lucide-react-native';
import {
  Screen,
  Card,
  SectionTitle,
  Empty,
  Loader,
  Button,
} from '../components/ui';
import {
  HomeTabSelector,
  type HomeTab,
} from '../components/home/HomeTabSelector';
import { getRamazanConfig } from '../services/ramazanService';
import { RamazanScreen } from './ramazan/RamazanScreen';
import { MosqueCard } from '../components/MosqueCard';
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
  const { colors } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);

  const {
    favorites,
    settings,
    toggleFavorite,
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
  const next = React.useMemo(() => nearestJamaat(nearby, now), [nearby, now]);

  const [tab, setTab] = useState<HomeTab>('nearby');
  const ramazanConfig = getRamazanConfig();
  const showRamazan = ramazanConfig.isEnabled && tab === 'ramazan';
  useEffect(() => {
    if (!ramazanConfig.isEnabled) setTab('nearby');
  }, [ramazanConfig.isEnabled]);

  const header = (
    <View style={s.header}>
      <View style={s.headerText}>
        <Text style={s.greeting}>{t('greeting')} 👋</Text>
        <View style={s.location}>
          <MapPin size={13} color={colors.primary} />
          <Text style={s.locText}>
            {location?.address ??
              t(isFindingAddress ? 'findingAddress' : 'addressUnavailable')}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('notifications')}
        onPress={() => navigation.navigate('Notifications')}
        style={({ pressed }) => [s.alertsButton, pressed && s.pressed]}
      >
        <Bell size={22} color={colors.primary} />
      </Pressable>
    </View>
  );

  return (
    <Screen>
      {ramazanConfig.isEnabled && (
        <>
          {header}
          <HomeTabSelector
            value={tab}
            onChange={setTab}
            labels={{
              nearby: t('ramazanNearby'),
              ramazan: t('ramazanSpecial'),
            }}
          />
        </>
      )}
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
            {!ramazanConfig.isEnabled && header}
            {/* <View style={s.demo}>
              <Text style={s.demoText}>ⓘ {t('demo')}</Text>
            </View> */}
            <Card style={s.next}>
              <View style={s.nextTop}>
                <View>
                  <Text style={s.eyebrow}>{t('nextJamaat')}</Text>
                  <Text style={s.prayer}>
                    {next?.prayer ?? t('unavailable')}
                  </Text>
                </View>
                <Clock3 color={colors.onFilled} size={23} />
              </View>
              <Text style={s.time}>{next?.time ?? '—'}</Text>
              <Text style={s.mosque}>
                {next?.mosque.name ?? nearby[0]?.name ?? t('noSource')}
              </Text>
              {next?.tomorrow && (
                <Text style={s.foot}>{t('jamaatTomorrow')}</Text>
              )}
            </Card>
            <SectionTitle
              title={`${t('nearby')} · ${t('within')} ${settings.radiusKm} KM`}
            />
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
              <Loader />
            ) : isError ? (
              <>
                <Empty
                  title="Could not load nearby mosques"
                  description="Check your connection and try again."
                />
                <Button
                  title="Retry"
                  onPress={() => {
                    refetch();
                  }}
                />
              </>
            ) : !nearby.length ? (
              <Empty
                title={t('noNearby')}
                description="Increase the search radius in Profile."
              />
            ) : (
              nearby.map(m => (
                <MosqueCard
                  key={m.placeId}
                  mosque={m}
                  now={now}
                  favorite={favorites.includes(m.placeId)}
                  onToggle={() => toggleFavorite(m.placeId)}
                  onPress={() =>
                    navigation.navigate('MosqueDetails', { mosqueDetails: m })
                  }
                  t={t}
                />
              ))
            )}
          </ScrollView>
        </View>
        {showRamazan && (
          <View style={s.ramazanPanel}>
            <RamazanScreen
              config={ramazanConfig}
              coordinates={coordinates ?? undefined}
              city={location?.city}
              mosques={nearby}
              onMosque={mosque =>
                navigation.navigate('MosqueDetails', { mosqueDetails: mosque })
              }
              onDirections={destination =>
                navigation.navigate('MosqueNavigation', {
                  destination,
                  origin: coordinates ?? null,
                })
              }
            />
          </View>
        )}
      </View>
    </Screen>
  );
}
const createStyles = (colors: Palette) =>
  StyleSheet.create({
    arrival: { gap: 10, marginBottom: 12 },
    arrivalTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
    arrivalInfo: { color: colors.muted, fontSize: 13 },
    panel: { flex: 1 },
    ramazanPanel: {
      ...StyleSheet.absoluteFill,
      backgroundColor: colors.background,
    },
    header: {
      paddingTop: 22,
      paddingBottom: 16,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    headerText: { flex: 1, marginEnd: 12 },
    greeting: { fontSize: 24, fontWeight: '800', color: colors.text },
    location: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 7,
    },
    locText: { flex: 1, fontSize: 11, color: colors.muted },
    alertsButton: {
      width: 48,
      height: 48,
      borderRadius: 15,
      backgroundColor: colors.softGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.75 },
    demo: {
      backgroundColor: colors.softWarning,
      padding: 9,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      borderRadius: 10,
      marginBottom: 14,
    },
    demoText: { fontSize: 11, color: colors.warningText, fontWeight: '600' },
    next: {
      padding: 17,
      backgroundColor: colors.filled,
      borderColor: colors.greenBorder,
    },
    nextTop: { flexDirection: 'row', justifyContent: 'space-between' },
    eyebrow: { fontSize: 11, color: colors.onFilledMuted, fontWeight: '700' },
    prayer: {
      fontSize: 22,
      color: colors.onFilled,
      fontWeight: '800',
      marginTop: 4,
    },
    time: {
      fontSize: 34,
      color: colors.onFilled,
      fontWeight: '800',
      marginTop: 14,
    },
    mosque: { fontSize: 12, color: colors.onFilledMuted, marginTop: 3 },
    foot: { fontSize: 10, color: colors.onFilledMuted },
  });
