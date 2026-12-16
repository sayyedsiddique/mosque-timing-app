import React, { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RamazanCalendarData } from '../../types/ramazan';
import {
  dateKey,
  formatRamazanDate,
  formatRamazanTime,
} from '../../utils/ramazanUtils';
import { RamazanEmpty, useRamazanUi } from './RamazanUI';

export function RamazanCalendar({
  calendar,
  city,
  sample,
}: {
  calendar: RamazanCalendarData | null;
  city?: string | null;
  sample: boolean;
}) {
  const { colors, language, t } = useRamazanUi();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(false);
  if (!calendar?.days.length)
    return <RamazanEmpty text={t.ramazanNoCalendar} />;
  const today = dateKey(Date.now(), calendar.timeZone);
  const cell = (
    value: string,
    index: number,
    header: boolean,
    current = false,
  ) => (
    <Text
      key={index}
      style={[
        s.cell,
        index === 0 && s.day,
        (current || header) && s.bold,
        {
          color: current ? colors.primary : header ? colors.muted : colors.text,
        },
      ]}
    >
      {value}
    </Text>
  );
  return (
    <View style={s.container}>
      <Text style={[s.city, { color: colors.muted }]}>
        {city || t.ramazanCityUnknown}
      </Text>
      {sample && (
        <Text style={[s.city, { color: colors.muted }]}>
          {t.ramazanMockCity}
        </Text>
      )}
      <View style={[s.row, { backgroundColor: colors.surface }]}>
        {[
          t.ramazanDayColumn,
          t.ramazanDateColumn,
          t.ramazanWeekday,
          t.ramazanSehri,
          t.ramazanIftar,
        ].map((value, i) => cell(value, i, true))}
      </View>
      <ScrollView ref={scroll}>
        {calendar.days.map(day => {
          const current = day.date === today;
          return (
            <View
              key={day.date}
              onLayout={
                current
                  ? event => {
                      if (scrolled.current) return;
                      scroll.current?.scrollTo({
                        y: event.nativeEvent.layout.y,
                        animated: false,
                      });
                      scrolled.current = true;
                    }
                  : undefined
              }
              style={[
                s.row,
                {
                  borderColor: colors.border,
                  backgroundColor: current
                    ? colors.softGreen
                    : colors.background,
                },
              ]}
            >
              {[
                new Intl.NumberFormat(language).format(day.day),
                formatRamazanDate(day.date, language),
                formatRamazanDate(day.date, language, true),
                formatRamazanTime(day.sehri, language, calendar.timeZone),
                formatRamazanTime(day.iftar, language, calendar.timeZone),
              ].map((value, i) => cell(value, i, false, current))}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  city: { marginBottom: 10 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 13,
  },
  cell: { flex: 1, fontSize: 12, textAlign: 'center', paddingHorizontal: 2 },
  day: { flex: 0.65 },
  bold: { fontWeight: '700' },
});
