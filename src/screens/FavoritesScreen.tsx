import { useJamaatClock } from '../hooks/useJamaatClock';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import React from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { Screen } from '../components/ui';
import { useAppTheme } from '../theme';
import {
  EmptyState,
  MosqueSkeleton,
  OfflineState,
} from '../components/states';
import { MosqueCard } from '../components/MosqueCard';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
export function FavoritesScreen({ navigation }: any) {
  const { mosques, favorites, toggleFavorite, settings, loading, refresh } =
    useApp();
  const { isOffline, checkConnection } = useNetworkStatus();
  const now = useJamaatClock();
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const list = mosques.filter(m => favorites.includes(m.placeId));
  const handleRetry = React.useCallback(async () => {
    const online = await checkConnection();
    if (online) await refresh();
  }, [checkConnection, refresh]);
  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text
          accessibilityRole="header"
          style={[
            s.title,
            { color: dark ? colors.text : '#084B31' },
            !dark && s.titleSerif,
          ]}
        >
          {t('favorites')}
        </Text>
        {loading && !mosques.length ? (
          <MosqueSkeleton count={3} />
        ) : isOffline && favorites.length > 0 && list.length === 0 ? (
          <OfflineState onRetry={handleRetry} />
        ) : list.length === 0 ? (
          <EmptyState
            title={t('noFavorites')}
            description={t('stateEmptyFavoritesDesc')}
          />
        ) : (
          <>
            {isOffline && (
              <OfflineState variant="banner" onRetry={handleRetry} />
            )}
            {list.map(m => (
              <MosqueCard
                key={m.placeId}
                mosque={m}
                now={now}
                favorite
                onToggle={() => toggleFavorite(m.placeId)}
                onPress={() =>
                  navigation.navigate('MosqueDetails', { placeId: m.placeId })
                }
                t={t}
              />
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
const s = StyleSheet.create({
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 14,
    marginBottom: 14,
  },
  titleSerif: {
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 29,
    fontWeight: '700',
  },
});
