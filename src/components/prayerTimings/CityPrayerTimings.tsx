import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CalendarDays, Sun, WifiOff } from 'lucide-react-native';
import {
  useCityPrayerTimings,
  type UseCityPrayerTimingsOptions,
  type UseCityPrayerTimingsResult,
} from '../../hooks/useCityPrayerTimings';
import { useApp } from '../../store/AppContext';
import { STRINGS } from '../../i18n/translations';
import { useAppTheme, type Palette } from '../../theme';
import { PrayerTimingError } from './PrayerTimingError';
import { PrayerTimingGrid, type PrayerTimingGridProps } from './PrayerTimingGrid';
import { PrayerTimingSkeleton } from './PrayerTimingSkeleton';

export type CityPrayerTimingsProps = UseCityPrayerTimingsOptions & {
  activeKey?: PrayerTimingGridProps['activeKey'];
  testID?: string;
  /** Optional pre-loaded hook state to share with HomeScreen without duplicate fetches. */
  timingsState?: UseCityPrayerTimingsResult;
};

export function CityPrayerTimings({
  timingsState,
  ...props
}: CityPrayerTimingsProps) {
  if (timingsState) {
    return (
      <CityPrayerTimingsContent state={timingsState} {...props} />
    );
  }
  return <CityPrayerTimingsLoader {...props} />;
}

function CityPrayerTimingsLoader({
  coordinates,
  cityName,
  locationLabel,
  activeKey,
  calculationConfig,
  testID,
}: Omit<CityPrayerTimingsProps, 'timingsState'>) {
  const state = useCityPrayerTimings({
    coordinates,
    cityName,
    locationLabel,
    calculationConfig,
  });
  return <CityPrayerTimingsContent state={state} activeKey={activeKey} testID={testID} />;
}

function CityPrayerTimingsContent({
  state,
  activeKey,
  testID,
}: {
  state: UseCityPrayerTimingsResult;
  activeKey?: PrayerTimingGridProps['activeKey'];
  testID?: string;
}) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const { settings } = useApp();
  const t = React.useCallback(
    (key: string) => STRINGS[settings.language][key] ?? key,
    [settings.language],
  );
  const s = React.useMemo(() => createStyles(colors, dark), [colors, dark]);

  const {
    status,
    record,
    items,
    displayDate,
    cityLabel,
    error,
    isOffline,
    locationUnavailable,
    retry,
  } = state;

  const subtitle = cityLabel ?? (locationUnavailable ? null : t('findingAddress'));

  return (
    <View testID={testID ?? 'city-prayer-timings'} style={s.container}>
      {/* Section Header */}
      <View style={s.header}>
        <View style={s.titleRow}>
          <View style={s.iconBadge}>
            <Sun
              size={15}
              color={dark ? colors.warning : '#0B6340'}
              strokeWidth={2.1}
            />
          </View>
          <View style={s.headingText}>
            <Text numberOfLines={1} style={s.title}>
              {t('cityPrayerTimingsTitle')}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} style={s.subtitle}>
                {subtitle}
              </Text>
            ) : null}
          </View>

          {displayDate ? (
            <View style={s.datePill}>
              <CalendarDays
                size={12}
                color={dark ? colors.warning : '#8A6010'}
                strokeWidth={1.9}
              />
              <Text numberOfLines={1} style={s.dateText}>
                {displayDate}
              </Text>
            </View>
          ) : null}
        </View>

        {isOffline && record ? (
          <View style={s.offlineBanner}>
            <WifiOff
              size={12}
              color={dark ? colors.warningText : '#6E4F12'}
              strokeWidth={2}
            />
            <Text numberOfLines={1} style={s.offlineBannerText}>
              {t('cityPrayerOfflineBanner')}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Body States */}
      {status === 'loading' ? (
        <PrayerTimingSkeleton />
      ) : status === 'success' && record ? (
        <PrayerTimingGrid items={items} activeKey={activeKey} />
      ) : locationUnavailable ? (
        <PrayerTimingError
          variant="location"
          message={t('cityPrayerLocationMissing')}
          retryLabel={t('cityPrayerRetry')}
        />
      ) : status === 'unavailable' ? (
        <PrayerTimingError
          variant="offline"
          message={error ?? t('cityPrayerUnavailable')}
          retryLabel={t('cityPrayerRetry')}
          onRetry={retry}
        />
      ) : (
        <PrayerTimingError
          variant="error"
          message={error ?? t('cityPrayerError')}
          retryLabel={t('cityPrayerRetry')}
          onRetry={retry}
        />
      )}
    </View>
  );
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    container: {
      marginTop: 18,
    },
    header: {
      marginBottom: 11,
      gap: 8,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconBadge: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: dark ? colors.softWarning : '#E2F1E8',
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : '#C8DFD0',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headingText: {
      flex: 1,
      marginEnd: 4,
    },
    title: {
      fontSize: 15,
      lineHeight: 19,
      fontWeight: '700',
      color: dark ? colors.text : '#0B2219',
    },
    subtitle: {
      fontSize: 12,
      lineHeight: 15,
      fontWeight: '500',
      color: dark ? colors.muted : '#4F6158',
      marginTop: 1,
    },
    datePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 4.5,
      borderRadius: 999,
      backgroundColor: dark ? colors.softWarning : '#F8EED6',
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : '#DFC78B',
    },
    dateText: {
      fontSize: 11,
      lineHeight: 14,
      fontWeight: '600',
      color: dark ? colors.warningText : '#5E4410',
      fontVariant: ['tabular-nums'],
    },
    offlineBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: dark ? colors.softWarning : '#FBF0D9',
      borderWidth: 1,
      borderColor: dark ? colors.warningBorder : '#DFC78B',
    },
    offlineBannerText: {
      fontSize: 11,
      fontWeight: '600',
      color: dark ? colors.warningText : '#5E4410',
    },
  });
