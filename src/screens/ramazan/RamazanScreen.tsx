import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

const bgPattern = require('../../assets/ramazan/pattern-bg.png');
import { Button, Card, Loader } from '../../components/ui';
import { DailyDuaCard } from '../../components/ramazan/DailyDuaCard';
import { RamazanCalendar } from '../../components/ramazan/RamazanCalendar';
import {
  RamazanEssentials,
  type RamazanFeature,
} from '../../components/ramazan/RamazanEssentials';
import { RamazanTimingCard } from '../../components/ramazan/RamazanTimingCard';
import {
  RamazanModal,
  RamazanSectionHeader,
  useRamazanUi,
} from '../../components/ramazan/RamazanUI';
import {
  IftarArrangementSection,
  TaraweehSection,
} from '../../components/ramazan/RamazanVenues';
import { RozaTracker } from '../../components/ramazan/RozaTracker';
import { ramazanDuas } from '../../data/ramazanDuas';
import type { Coordinates } from '../../services/locationService';
import { getRamazanData } from '../../services/ramazanService';
import type { Mosque } from '../../types';
import type { RamazanConfig, RamazanVenue } from '../../types/ramazan';
import { distanceBetweenKm } from '../../utils/distanceCalculator';
import {
  dateKey,
  formatRamazanDate,
  formatRamazanTime,
} from '../../utils/ramazanUtils';

type Props = {
  config: RamazanConfig;
  coordinates?: Coordinates;
  city?: string | null;
  mosques: Mosque[];
  onMosque: (mosque: Mosque) => void;
  onDirections: (venue: RamazanVenue) => void;
};

type ModalKey =
  | 'ramazanCalendar'
  | 'ramazanNearbyTaraweeh'
  | 'ramazanArrangements'
  | 'ramazanDuas';

export function RamazanScreen({
  config,
  coordinates,
  city,
  mosques,
  onMosque,
  onDirections,
}: Props) {
  const { colors, dark, language, t } = useRamazanUi();
  const [modal, setModal] = useState<ModalKey>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef({ ramazanRoza: 0 });
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: [
      'ramazan',
      config,
      coordinates?.latitude,
      coordinates?.longitude,
    ],
    queryFn: () => getRamazanData(config, coordinates),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const calendar = data?.calendar ?? null;
  const timeZone = calendar?.timeZone ?? 'UTC';
  const [today, setToday] = useState(() => dateKey(Date.now(), timeZone));
  useEffect(() => {
    const update = () => setToday(dateKey(Date.now(), timeZone));
    update();
    const timer = setInterval(update, 1000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') update();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [timeZone]);
  const current = calendar?.days.find(day => day.date === today);
  const dua = ramazanDuas[((current?.day ?? 1) - 1) % ramazanDuas.length];
  const mock = data?.source === 'mock';

  const compareDistance = (
    a: { venue: RamazanVenue },
    b: { venue: RamazanVenue },
  ) =>
    coordinates
      ? distanceBetweenKm(coordinates, a.venue) -
        distanceBetweenKm(coordinates, b.venue)
      : 0;

  const venueProps = {
    origin: coordinates,
    timeZone,
    details: (venue: RamazanVenue) => {
      const mosque =
        venue.placeId && mosques.find(item => item.placeId === venue.placeId);
      return mosque
        ? {
            label: t.ramazanDetails,
            run: () => {
              setModal(undefined);
              onMosque(mosque);
            },
          }
        : undefined;
    },
  };

  const shareCalendar = () => {
    if (!calendar?.days.length) {
      Alert.alert(t.ramazanNoCalendar);
      return;
    }
    const rows = calendar.days.map(day =>
      [
        day.day,
        formatRamazanDate(day.date, language),
        formatRamazanTime(day.sehri, language, timeZone),
        formatRamazanTime(day.iftar, language, timeZone),
      ].join(' · '),
    );
    const message = [
      ...(mock ? [t.ramazanMock, t.ramazanMockCity] : []),
      calendar.city,
      t.ramazanCalendar,
      [
        t.ramazanDayColumn,
        t.ramazanDateColumn,
        t.ramazanSehri,
        t.ramazanIftar,
      ].join(' · '),
      ...rows,
    ].join('\n');
    Share.share({ message }).catch(() => Alert.alert(t.ramazanActionError));
  };

  const select = (feature: RamazanFeature) => {
    switch (feature) {
      case 'ramazanCalendar':
      case 'ramazanDuas':
        setModal(feature);
        break;
      case 'ramazanTaraweeh':
        setModal('ramazanNearbyTaraweeh');
        break;
      case 'ramazanRoza':
        scroll.current?.scrollTo({
          y: positions.current.ramazanRoza,
          animated: true,
        });
        break;
      case 'ramazanShareCalendar':
        shareCalendar();
        break;
      default:
        Alert.alert(t[feature], t.ramazanComingSoon);
    }
  };

  const taraweeh = [...(data?.taraweeh ?? [])].sort(compareDistance);
  const iftar = (data?.iftar ?? [])
    .filter(item => item.available)
    .sort(compareDistance);
  return (
    <View style={s.root}>
      {dark && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="ramazanScreenBg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#02130D" />
                <Stop offset="0.35" stopColor="#020D09" />
                <Stop offset="1" stopColor="#010705" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#ramazanScreenBg)" />
          </Svg>
          <Image
            source={bgPattern}
            resizeMode="cover"
            style={s.screenPattern}
            accessibilityIgnoresInvertColors
          />
        </View>
      )}
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        {isPending ? (
          <Loader />
        ) : isError ? (
          <Card>
            <Text style={{ color: colors.danger }}>{t.ramazanError}</Text>
            <Button
              title={t.ramazanRetry}
              outline
              onPress={() => {
                refetch();
              }}
            />
          </Card>
        ) : (
          <RamazanTimingCard calendar={calendar} today={today} />
        )}
        <RamazanEssentials onSelect={select} />
        <RamazanSectionHeader title={t.ramazanDailyDua} ornate />
        <DailyDuaCard dua={dua} />
        <View
          onLayout={event => {
            positions.current.ramazanRoza = event.nativeEvent.layout.y;
          }}
        >
          <RamazanSectionHeader title={t.ramazanRoza} ornate />
          <RozaTracker key={config.seasonId} config={config} />
        </View>
      </ScrollView>
      {modal && (
        <RamazanModal title={t[modal]} close={() => setModal(undefined)}>
          {modal !== 'ramazanDuas' && isPending ? (
            <Loader />
          ) : modal !== 'ramazanDuas' && isError ? (
            <Card>
              <Text style={{ color: colors.danger }}>{t.ramazanError}</Text>
              <Button
                title={t.ramazanRetry}
                outline
                onPress={() => {
                  refetch();
                }}
              />
            </Card>
          ) : modal === 'ramazanCalendar' ? (
            <RamazanCalendar calendar={calendar} city={city} sample={mock} />
          ) : (
            <ScrollView>
              {modal === 'ramazanDuas' &&
                ramazanDuas.map(item => (
                  <DailyDuaCard key={item.id} dua={item} />
                ))}
              {modal === 'ramazanNearbyTaraweeh' && (
                <TaraweehSection items={taraweeh} {...venueProps} />
              )}
              {modal === 'ramazanArrangements' && (
                <IftarArrangementSection items={iftar} {...venueProps} />
              )}
            </ScrollView>
          )}
        </RamazanModal>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  screenPattern: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    width: '100%',
    height: 220,
    opacity: 0.16,
  },
  content: { paddingBottom: 20 },
});
