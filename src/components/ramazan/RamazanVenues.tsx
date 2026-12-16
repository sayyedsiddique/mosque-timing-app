import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Coordinates } from '../../services/locationService';
import type {
  EidSchedule,
  IftarArrangement,
  KhatmEvent,
  RamazanVenue,
  TaraweehMosque,
} from '../../types/ramazan';
import { distanceBetweenKm } from '../../utils/distanceCalculator';
import { formatRamazanDate, formatRamazanTime } from '../../utils/ramazanUtils';
import { Button, Card } from '../ui';
import { RamazanEmpty, RamazanSectionHeader, useRamazanUi } from './RamazanUI';

type VenueAction = { label: string; run: () => void };
type SharedProps = {
  origin?: Coordinates;
  timeZone: string;
  details: (venue: RamazanVenue) => VenueAction | undefined;
};

function VenueCard({
  venue,
  origin,
  action,
  children,
}: {
  venue: RamazanVenue;
  origin?: Coordinates;
  action?: VenueAction;
  children: React.ReactNode;
}) {
  const { colors, language, t } = useRamazanUi();
  const distance = origin ? distanceBetweenKm(origin, venue) : undefined;
  return (
    <Card style={s.card}>
      <View style={s.titleRow}>
        <Text style={[s.name, { color: colors.text }]}>{venue.name}</Text>
        {distance !== undefined && Number.isFinite(distance) && (
          <Text style={{ color: colors.muted }}>
            {t.ramazanKm.replace(
              '{distance}',
              new Intl.NumberFormat(language, {
                maximumFractionDigits: 1,
              }).format(distance),
            )}
          </Text>
        )}
      </View>
      {children}
      {action && <Button title={action.label} onPress={action.run} outline />}
    </Card>
  );
}

export function TaraweehMosqueCard({
  item,
  origin,
  timeZone,
  details,
}: SharedProps & { item: TaraweehMosque }) {
  const { colors, language, t } = useRamazanUi();
  return (
    <VenueCard venue={item.venue} origin={origin} action={details(item.venue)}>
      <Text style={[s.time, { color: colors.primary }]}>
        {formatRamazanTime(item.time, language, timeZone)}
      </Text>
      {item.rakats !== undefined && (
        <Text style={{ color: colors.muted }}>
          {t.ramazanRakats.replace('{count}', String(item.rakats))}
        </Text>
      )}
      {item.khatmDate && (
        <Text style={{ color: colors.muted }}>
          {t.ramazanKhatm} · {formatRamazanDate(item.khatmDate, language)}
        </Text>
      )}
    </VenueCard>
  );
}

export function TaraweehSection({
  items,
  onViewAll,
  ...props
}: SharedProps & { items: TaraweehMosque[]; onViewAll?: () => void }) {
  const { t } = useRamazanUi();
  return (
    <>
      {onViewAll && (
        <RamazanSectionHeader
          title={t.ramazanNearbyTaraweeh}
          onViewAll={items.length ? onViewAll : undefined}
        />
      )}
      {items.length ? (
        <View style={s.list}>
          {items.slice(0, onViewAll ? 3 : undefined).map(item => (
            <TaraweehMosqueCard key={item.venue.id} item={item} {...props} />
          ))}
        </View>
      ) : (
        <RamazanEmpty text={t.ramazanNoTaraweeh} />
      )}
    </>
  );
}

export function IftarArrangementSection({
  items,
  onViewAll,
  origin,
  details,
}: SharedProps & { items: IftarArrangement[]; onViewAll?: () => void }) {
  const { t, colors } = useRamazanUi();
  return (
    <>
      {onViewAll && (
        <RamazanSectionHeader
          title={t.ramazanArrangements}
          onViewAll={items.length ? onViewAll : undefined}
        />
      )}
      {items.length ? (
        <View style={s.list}>
          {items.slice(0, onViewAll ? 3 : undefined).map(item => (
            <VenueCard
              key={item.venue.id}
              venue={item.venue}
              origin={origin}
              action={details(item.venue)}
            >
              <Text style={{ color: colors.primary }}>
                {t.ramazanAvailable}
              </Text>
              {item.details && (
                <Text style={{ color: colors.muted }}>{item.details}</Text>
              )}
            </VenueCard>
          ))}
        </View>
      ) : (
        <RamazanEmpty text={t.ramazanNoIftar} />
      )}
    </>
  );
}

export function KhatmEQuranSection({
  items,
  origin,
  timeZone,
  details,
}: SharedProps & { items: KhatmEvent[] }) {
  const { t, colors, language } = useRamazanUi();
  return (
    <>
      <RamazanSectionHeader title={t.ramazanKhatm} />
      {items.length ? (
        items.map(item => (
          <VenueCard
            key={`${item.venue.id}-${item.date}-${item.time}`}
            venue={item.venue}
            origin={origin}
            action={details(item.venue)}
          >
            <Text style={{ color: colors.muted }}>
              {formatRamazanDate(item.date, language)} ·{' '}
              {t.ramazanDay.replace('{day}', String(item.day))}
            </Text>
            {item.time !== undefined && (
              <Text style={[s.time, { color: colors.primary }]}>
                {formatRamazanTime(item.time, language, timeZone)}
              </Text>
            )}
          </VenueCard>
        ))
      ) : (
        <RamazanEmpty text={t.ramazanNoKhatm} />
      )}
    </>
  );
}

export function EidNamazSection({
  items,
  origin,
  timeZone,
  directions,
}: Omit<SharedProps, 'details'> & {
  items: EidSchedule[];
  directions: (venue: RamazanVenue) => VenueAction | undefined;
}) {
  const { t, colors, language } = useRamazanUi();
  return (
    <>
      <RamazanSectionHeader title={t.ramazanEid} />
      {items.length ? (
        items.map(item => (
          <VenueCard
            key={item.venue.id}
            venue={item.venue}
            origin={origin}
            action={directions(item.venue)}
          >
            <Text style={{ color: colors.muted }}>{item.venue.address}</Text>
            {item.jamaats.map((time, index) => (
              <Text
                key={`${time}-${index}`}
                style={[s.time, { color: colors.primary }]}
              >
                {t.jamaat} {index + 1} ·{' '}
                {formatRamazanTime(time, language, timeZone)}
              </Text>
            ))}
          </VenueCard>
        ))
      ) : (
        <RamazanEmpty text={t.ramazanNoEid} />
      )}
    </>
  );
}

const s = StyleSheet.create({
  card: { gap: 7 },
  list: { gap: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: '700' },
  time: { fontSize: 16, fontWeight: '700' },
});
