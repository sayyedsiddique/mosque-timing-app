import { AccountEntry } from '../auth/AccountModal';
import React from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  I18nManager,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Landmark } from 'lucide-react-native';
import { useIsFocused } from '@react-navigation/native';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Card, SectionTitle } from '../components/ui';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineState,
} from '../components/states';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import type { RootStackParamList, TabParamList } from '../navigation/types';
import { getLocaleTag } from '../i18n/languages';
import { STRINGS } from '../i18n/translations';
import { useApp } from '../store/AppContext';
import { RADIUS, useAppTheme } from '../theme';
import {
  contributionHistoryKey,
  loadContributions,
} from '../services/contributionHistory';

type Props = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'History'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function HistoryScreen({ navigation }: Props) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const { registration, settings } = useApp();
  const userId = registration.user?.id;
  const focused = useIsFocused();
  const history = useInfiniteQuery({
    queryKey: contributionHistoryKey(userId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      if (!userId) throw new Error('Missing user');
      return loadContributions(userId, pageParam, signal);
    },
    enabled: focused && Boolean(userId) && registration.status === 'ready',
    staleTime: 30000,
    getNextPageParam: (page, _pages, _last, params) =>
      page.nextCursor && !params.includes(page.nextCursor)
        ? page.nextCursor
        : undefined,
  });
  const t = (key: string) => STRINGS[settings.language][key] ?? key;
  const { isOffline, checkConnection } = useNetworkStatus(() => {
    if (
      focused &&
      userId &&
      registration.status === 'ready' &&
      !history.isFetching
    ) {
      history.refetch().catch(() => {});
    }
  });
  const handleRetry = React.useCallback(async () => {
    const online = await checkConnection();
    if (!online) return;
    if (registration.status === 'error') registration.load();
    else await history.refetch();
  }, [checkConnection, history, registration]);
  const entries = React.useMemo(() => {
    const records = history.data?.pages.flatMap(page => page.data) ?? [];
    return Array.from(
      new Map(records.map(entry => [entry.historyId, entry])).values(),
    );
  }, [history.data]);
  const mosqueCount = new Set(
    entries.map(entry => entry.mosque.placeId || entry.mosque.mosqueId),
  ).size;
  const locale = getLocaleTag(settings.language);
  const dateFormat = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const Chevron = I18nManager.isRTL ? ChevronLeft : ChevronRight;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {!userId && <AccountEntry />}
      {registration.status === 'checking' || history.isLoading ? (
        <View style={styles.initialLoader}>
          <LoadingState />
        </View>
      ) : (
        <FlatList
          data={entries}
          keyExtractor={entry => entry.historyId}
          refreshing={history.isRefetching && !history.isFetchingNextPage}
          onRefresh={userId ? () => history.refetch() : undefined}
          onEndReachedThreshold={0.3}
          onEndReached={() => {
            if (
              focused &&
              history.hasNextPage &&
              !history.isFetching &&
              !history.isError
            )
              history.fetchNextPage();
          }}
          ListFooterComponent={
            history.isFetchingNextPage ? (
              <LoadingState compact />
            ) : entries.length > 0 && history.isError ? (
              <Button
                title={t('stateErrorAction')}
                onPress={() =>
                  history.isFetchNextPageError
                    ? history.fetchNextPage()
                    : history.refetch()
                }
              />
            ) : undefined
          }
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <>
              <Text
                accessibilityRole="header"
                style={[
                  styles.title,
                  { color: dark ? colors.text : '#084B31' },
                  !dark && styles.titleSerif,
                ]}
              >
                {t('history')}
              </Text>
              {isOffline && entries.length > 0 && (
                <OfflineState
                  variant="banner"
                  retrying={history.isRefetching}
                  onRetry={handleRetry}
                />
              )}
              {(!history.isError || history.data) &&
                (!isOffline || entries.length > 0) &&
                registration.status !== 'error' && (
                  <Card
                    style={[
                      styles.summary,
                      !dark && styles.summaryLight,
                    ]}
                  >
                    {[
                      { label: 'Contributions', value: entries.length },
                      { label: 'Mosques updated', value: mosqueCount },
                    ].map(({ label, value }) => (
                      <View
                        key={label}
                        style={styles.stat}
                        accessible
                        accessibilityLabel={`${label}, ${value}`}
                      >
                        <Text style={[styles.count, { color: colors.primary }]}>
                          {value.toLocaleString(locale)}
                          {history.hasNextPage ? '+' : ''}
                        </Text>
                        <Text style={{ color: colors.muted }}>{label}</Text>
                      </View>
                    ))}
                  </Card>
                )}
              {entries.length > 0 && <SectionTitle title="Recent updates" />}
            </>
          }
          ListEmptyComponent={
            isOffline ? (
              <OfflineState
                retrying={history.isRefetching}
                onRetry={handleRetry}
              />
            ) : registration.status === 'error' || history.isError ? (
              <ErrorState
                title={t('stateErrorHistoryTitle')}
                description={t('stateErrorHistoryDesc')}
                retrying={history.isRefetching}
                onRetry={handleRetry}
              />
            ) : (
              <EmptyState
                title={t('stateEmptyHistoryTitle')}
                description={t('stateEmptyHistoryDesc')}
              />
            )
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                navigation.navigate('HistoryDetails', { contribution: item })
              }
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Card style={styles.entry}>
                <View
                  style={[
                    styles.icon,
                    {
                      backgroundColor: dark
                        ? colors.softGreen
                        : colors.softWarning,
                    },
                    !dark && styles.iconLightBorder,
                  ]}
                >
                  <Landmark color={colors.primary} size={20} />
                </View>
                <View style={styles.identity}>
                  <Text style={[styles.name, { color: colors.text }]}>
                    {item.mosque.name || item.prayerSchedule.mosqueName}
                  </Text>
                  <Text style={[styles.timestamp, { color: colors.muted }]}>
                    {dateFormat.format(new Date(item.updatedAt))}
                  </Text>
                </View>
                <Chevron color={colors.primary} size={18} />
              </Card>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 16 },
  titleSerif: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 29,
    fontWeight: '700',
  },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  summaryLight: {
    backgroundColor: '#FCF8EE',
    borderColor: '#DEC687',
  },
  stat: { flexGrow: 1, flexBasis: 110, gap: 4 },
  count: { fontSize: 27, fontWeight: '800' },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 11,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLightBorder: {
    borderWidth: 1,
    borderColor: 'rgba(220, 198, 146, 0.65)',
  },
  identity: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800' },
  timestamp: { fontSize: 13, marginTop: 4 },
  pressed: { opacity: 0.75 },
  initialLoader: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
