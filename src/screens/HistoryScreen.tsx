import React from 'react';
import {
  FlatList,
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
import { Button, Card, Empty, Loader, SectionTitle } from '../components/ui';
import type { RootStackParamList, TabParamList } from '../navigation/types';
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
  const { colors } = useAppTheme();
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
  const entries = React.useMemo(() => {
    const records = history.data?.pages.flatMap(page => page.data) ?? [];
    return Array.from(
      new Map(records.map(entry => [entry.historyId, entry])).values(),
    );
  }, [history.data]);
  const mosqueCount = new Set(
    entries.map(entry => entry.mosque.placeId || entry.mosque.mosqueId),
  ).size;
  const dateFormat = new Intl.DateTimeFormat(settings.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const Chevron = I18nManager.isRTL ? ChevronLeft : ChevronRight;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      {registration.status === 'checking' || history.isLoading ? (
        <Loader />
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
              <Loader />
            ) : entries.length > 0 && history.isError ? (
              <Button
                title="Retry"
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
                style={[styles.title, { color: colors.text }]}
              >
                {STRINGS[settings.language].history}
              </Text>
              {(!history.isError || history.data) &&
                registration.status !== 'error' && (
                  <Card style={styles.summary}>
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
                          {value.toLocaleString(settings.language)}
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
            registration.status === 'error' || history.isError ? (
              <View style={styles.retry}>
                <Empty
                  title="Could not load history"
                  description="Try again to reload your contributions."
                />
                <Button
                  title="Retry"
                  onPress={() => {
                    if (registration.status === 'error') registration.load();
                    else history.refetch();
                  }}
                />
              </View>
            ) : (
              <Empty
                title="No contributions yet"
                description="Your submitted prayer timing updates appear here."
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
                  style={[styles.icon, { backgroundColor: colors.softGreen }]}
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
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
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
  identity: { flex: 1 },
  name: { fontSize: 16, fontWeight: '800' },
  timestamp: { fontSize: 13, marginTop: 4 },
  pressed: { opacity: 0.75 },
  retry: { gap: 12 },
});
