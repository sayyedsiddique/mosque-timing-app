import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Moon, Sunrise } from 'lucide-react-native';
import { type RamazanCalendarData, type RamazanDay } from '../../types/ramazan';
import { formatRamazanTime } from '../../utils/ramazanUtils';
import { useRamazanCountdown } from '../../hooks/useRamazanCountdown';
import { Card } from '../ui';
import { RamazanProgress, useRamazanUi } from './RamazanUI';

const noDays: RamazanDay[] = [];

export const RamazanCountdown = memo(function Countdown({
  days,
}: {
  days: RamazanDay[];
}) {
  const event = useRamazanCountdown(days);
  const { colors, t } = useRamazanUi();
  return event ? (
    <View style={s.countdown}>
      <Text style={{ color: colors.muted }}>
        {event.kind === 'sehri' ? t.ramazanUntilSehri : t.ramazanUntilIftar}
      </Text>
      <Text style={[s.digits, { color: colors.primary }]}>
        {event.formatted}
      </Text>
      <RamazanProgress value={event.progress} />
    </View>
  ) : (
    <Text style={{ color: colors.muted }}>{t.ramazanNoCountdown}</Text>
  );
});

export function RamazanTimingCard({
  calendar,
  today,
}: {
  calendar: RamazanCalendarData | null;
  today: string;
}) {
  const { colors, language, t } = useRamazanUi();
  const timeZone = calendar?.timeZone ?? 'UTC';
  const day = calendar?.days.find(row => row.date === today);
  return (
    <Card
      style={[
        s.card,
        { backgroundColor: colors.softGreen, borderColor: colors.greenBorder },
      ]}
    >
      <View style={s.header}>
        <Text style={[s.heading, { color: colors.text }]}>
          {t.ramazanMubarak}
        </Text>
        {day && (
          <Text style={[s.heading, s.day, { color: colors.text }]}>
            {t.ramazanDay.replace(
              '{day}',
              new Intl.NumberFormat(language).format(day.day),
            )}
          </Text>
        )}
      </View>
      <View style={s.row}>
        {(
          [
            { key: 'sehri', label: t.ramazanSehri, Icon: Sunrise },
            { key: 'iftar', label: t.ramazanIftar, Icon: Moon },
          ] as const
        ).map(({ key, label, Icon }) => (
          <View key={key} style={[s.time, { backgroundColor: colors.surface }]}>
            <Icon size={20} color={colors.primary} />
            <Text style={{ color: colors.muted }}>{label}</Text>
            <Text style={[s.value, { color: colors.text }]}>
              {formatRamazanTime(day?.[key], language, timeZone)}
            </Text>
          </View>
        ))}
      </View>
      {!day && <Text style={{ color: colors.muted }}>{t.ramazanNoTiming}</Text>}
      <RamazanCountdown days={calendar?.days ?? noDays} />
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 8 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
  },
  heading: { flexShrink: 1, fontSize: 16, fontWeight: '700' },
  day: { textAlign: 'right' },
  row: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  time: { flex: 1, padding: 10, borderRadius: 12, gap: 5 },
  value: { fontWeight: '700', fontSize: 19 },
  countdown: { gap: 7 },
  digits: { fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
