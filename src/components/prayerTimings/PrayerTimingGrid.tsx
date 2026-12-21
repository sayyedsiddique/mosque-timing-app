import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { PrayerTimingDisplayItem } from '../../types/prayerTiming.types';
import { PrayerTimingCard } from './PrayerTimingCard';

export type PrayerTimingGridProps = {
  items: PrayerTimingDisplayItem[];
  testID?: string;
};

export const PrayerTimingGrid = React.memo(
  ({ items, testID }: PrayerTimingGridProps) => {
  const firstRow = items.slice(0, 3);
  const secondRow = items.slice(3, 6);

  return (
    <View testID={testID ?? 'prayer-timing-grid'} style={styles.grid}>
      <View style={styles.row}>
        {firstRow.map(item => (
          <PrayerTimingCard key={item.key} item={item} />
        ))}
      </View>
      <View style={styles.row}>
        {secondRow.map(item => (
          <PrayerTimingCard key={item.key} item={item} />
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  grid: {
    gap: 9,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 9,
  },
});
