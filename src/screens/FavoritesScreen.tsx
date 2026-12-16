import { useJamaatClock } from '../hooks/useJamaatClock';
import React from 'react';
import { ScrollView } from 'react-native';
import { Screen, SectionTitle, Empty } from '../components/ui';
import { MosqueCard } from '../components/MosqueCard';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
export function FavoritesScreen({ navigation }: any) {
  const { mosques, favorites, toggleFavorite, settings } = useApp();
  const now = useJamaatClock();
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const list = mosques.filter(m => favorites.includes(m.placeId));
  return (
    <Screen>
      <ScrollView>
        <SectionTitle title={t('favorites')} />
        {list.length === 0 ? (
          <Empty
            title={t('noFavorites')}
            description="Tap the heart on a mosque card to save it here."
          />
        ) : (
          list.map(m => (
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
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
