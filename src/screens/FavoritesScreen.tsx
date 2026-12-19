import { useJamaatClock } from '../hooks/useJamaatClock';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import React from 'react';
import { ScrollView } from 'react-native';
import { Screen, SectionTitle } from '../components/ui';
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
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const list = mosques.filter(m => favorites.includes(m.placeId));
  const handleRetry = React.useCallback(async () => {
    const online = await checkConnection();
    if (online) await refresh();
  }, [checkConnection, refresh]);
  return (
    <Screen>
      <ScrollView>
        <SectionTitle title={t('favorites')} />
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
