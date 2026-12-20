import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  useMutation,
  useIsMutating,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { loadRozaDays, saveRozaDays } from '../../services/storageService';
import type { RamazanConfig, RozaTrackerData } from '../../types/ramazan';
import { RADIUS } from '../../theme';
import { Button, Card, Loader } from '../ui';
import { RamazanProgress, useRamazanUi } from './RamazanUI';

export function RozaTracker({ config }: { config: RamazanConfig }) {
  const { colors, dark, t, language } = useRamazanUi();
  const client = useQueryClient();
  const saving = React.useRef(false);
  const key = ['rozaTracker', config.seasonId, config.totalDays];
  const mutationKey = ['saveRozaTracker', config.seasonId];
  const isSaving = useIsMutating({ mutationKey }) > 0;
  const query = useQuery({
    queryKey: key,
    queryFn: async (): Promise<RozaTrackerData> => {
      const saved = await loadRozaDays(config.seasonId);
      return {
        completedDays: Array.isArray(saved)
          ? [
              ...new Set(
                saved.filter(
                  (day): day is number =>
                    Number.isInteger(day) &&
                    day >= 1 &&
                    day <= config.totalDays,
                ),
              ),
            ]
          : [],
      };
    },
  });
  const mutation = useMutation({
    mutationKey,
    mutationFn: (days: number[]) => saveRozaDays(config.seasonId, days),
    onSuccess: (_, days) =>
      client.setQueryData<RozaTrackerData>(key, { completedDays: days }),
    onSettled: () => {
      saving.current = false;
    },
  });
  if (query.isPending) return <Loader />;
  if (query.isError)
    return (
      <Card>
        <Text style={{ color: colors.danger }}>{t.ramazanTrackerError}</Text>
        <Button
          title={t.ramazanRetry}
          onPress={() => {
            query.refetch();
          }}
          outline
        />
      </Card>
    );
  const completed = query.data.completedDays;
  const number = new Intl.NumberFormat(language);
  return (
    <Card style={[s.card, dark ? s.cardDark : s.cardLight]}>
      <Text style={[s.title, { color: colors.text }]}>
        {t.ramazanCompleted
          .replace('{done}', number.format(completed.length))
          .replace('{total}', number.format(config.totalDays))}
      </Text>
      <RamazanProgress value={completed.length / config.totalDays} />
      <View style={s.grid}>
        {Array.from({ length: config.totalDays }, (_, index) => {
          const day = index + 1;
          const done = completed.includes(day);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{
                checked: done,
                disabled: isSaving,
              }}
              accessibilityLabel={t.ramazanDay.replace(
                '{day}',
                number.format(day),
              )}
              key={day}
              disabled={isSaving}
              onPress={() => {
                if (saving.current) return;
                saving.current = true;
                mutation.mutate(
                  done
                    ? completed.filter(value => value !== day)
                    : [...completed, day],
                );
              }}
              style={[
                s.day,
                {
                  borderColor: done
                    ? dark
                      ? '#D7B257'
                      : colors.greenBorder
                    : dark
                    ? 'rgba(130, 180, 155, 0.26)'
                    : colors.border,
                  backgroundColor: done
                    ? dark
                      ? '#0A5E3E'
                      : colors.filled
                    : dark
                    ? '#04140E'
                    : colors.surface,
                },
              ]}
            >
              <Text style={{ color: done ? colors.onFilled : colors.text }}>
                {number.format(day)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {mutation.isError && (
        <Text style={{ color: colors.danger }}>{t.ramazanTrackerError}</Text>
      )}
      <Text style={{ color: colors.muted }}>{t.ramazanTrackerPrivate}</Text>
    </Card>
  );
}

const s = StyleSheet.create({
  card: { gap: 10 },
  cardDark: {
    backgroundColor: '#051A12',
    borderColor: 'rgba(130, 180, 155, 0.28)',
  },
  cardLight: {
    backgroundColor: '#FFFCF5',
    borderColor: '#E5DAC2',
  },
  title: { fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  day: {
    minWidth: 37,
    minHeight: 38,
    padding: 5,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
