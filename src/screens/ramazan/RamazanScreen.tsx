import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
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
  EidNamazSection,
  IftarArrangementSection,
  KhatmEQuranSection,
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
  const { colors, language, t } = useRamazanUi();
  const [modal, setModal] = useState<ModalKey>();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef({ ramazanEid: 0, ramazanRoza: 0 });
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
      case 'ramazanEid':
      case 'ramazanRoza':
        scroll.current?.scrollTo({
          y: positions.current[feature],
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
  const khatm = (data?.khatm ?? [])
    .filter(
      item =>
        item.date > today ||
        (item.date === today &&
          (item.time === undefined || item.time >= Date.now())),
    )
    .sort(
      (a, b) => a.date.localeCompare(b.date) || (a.time ?? 0) - (b.time ?? 0),
    );
  const eid = (data?.eid ?? [])
    .map(item => ({
      ...item,
      jamaats: item.jamaats.filter(Number.isFinite).sort((a, b) => a - b),
    }))
    .filter(item => item.jamaats.length)
    .sort(compareDistance);
  return (
    <>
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
        {!isPending && !isError && (
          <>
            <TaraweehSection
              items={taraweeh}
              onViewAll={() => setModal('ramazanNearbyTaraweeh')}
              {...venueProps}
            />
            <IftarArrangementSection
              items={iftar}
              onViewAll={() => setModal('ramazanArrangements')}
              {...venueProps}
            />
            <KhatmEQuranSection items={khatm} {...venueProps} />
            <View
              onLayout={event => {
                positions.current.ramazanEid = event.nativeEvent.layout.y;
              }}
            >
              <EidNamazSection
                items={eid}
                origin={coordinates}
                timeZone={timeZone}
                directions={venue =>
                  mock
                    ? undefined
                    : {
                        label: t.ramazanDirections,
                        run: () => onDirections(venue),
                      }
                }
              />
            </View>
          </>
        )}
        <RamazanSectionHeader title={t.ramazanDailyDua} />
        <DailyDuaCard dua={dua} />
        <View
          onLayout={event => {
            positions.current.ramazanRoza = event.nativeEvent.layout.y;
          }}
        >
          <RamazanSectionHeader title={t.ramazanRoza} />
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
    </>
  );
}

const s = StyleSheet.create({ content: { paddingBottom: 18 } });
