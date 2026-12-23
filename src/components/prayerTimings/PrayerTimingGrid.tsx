import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { PrayerTimingDisplayItem } from '../../types/prayerTiming.types';
import { PrayerTimingCard } from './PrayerTimingCard';

export type PrayerTimingGridProps = {
  items: PrayerTimingDisplayItem[];
  activeKey?: PrayerTimingDisplayItem['key'];
  testID?: string;
};

export const PrayerTimingGrid = React.memo(
  ({ items, activeKey, testID }: PrayerTimingGridProps) => {
  const firstRow = items.slice(0, 3);
  const secondRow = items.slice(3, 6);

  return (
    <View testID={testID ?? 'prayer-timing-grid'} style={styles.grid}>
      <View style={styles.row}>
        {firstRow.map(item => (
          <PrayerTimingCard key={item.key} item={item} active={item.key === activeKey} />
        ))}
      </View>
      <View style={styles.row}>
        {secondRow.map(item => (
          <PrayerTimingCard key={item.key} item={item} active={item.key === activeKey} />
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
