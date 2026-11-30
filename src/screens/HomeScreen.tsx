import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  RefreshControl,
} from 'react-native';
import { MapPin, Clock3 } from 'lucide-react-native';
import { Screen, Card, SectionTitle, Empty, Loader } from '../components/ui';
import { MosqueCard } from '../components/MosqueCard';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { COLORS } from '../theme';
export function HomeScreen({ navigation }: any) {
  const {
    mosques,
    favorites,
    settings,
    loading,
    toggleFavorite,
    notificationMosque,
    refresh,
    coordinates,
  } = useApp();
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refresh}
            tintColor={COLORS.primary}
          />
        }
      >
        <View style={s.header}>
          <View>
            <Text style={s.greeting}>{t('greeting')} 👋</Text>
            <View style={s.location}>
              <MapPin size={13} color={COLORS.primary} />
              <Text style={s.locText}>
                {coordinates?.latitude.toFixed(4)}, {coordinates?.longitude.toFixed(4)}
              </Text>
            </View>
          </View>
          <View style={s.avatar}>
            <Text style={s.avatarText}>M</Text>
          </View>
        </View>
        <View style={s.demo}>
          <Text style={s.demoText}>ⓘ {t('demo')}</Text>
        </View>
        <Card style={s.next}>
          <View style={s.nextTop}>
            <View>
              <Text style={s.eyebrow}>{t('nextJamaat')}</Text>
              <Text style={s.prayer}>Dhuhr</Text>
            </View>
            <Clock3 color="#fff" size={23} />
          </View>
          <Text style={s.time}>01:15 PM</Text>
          <Text style={s.mosque}>
            {notificationMosque?.name ?? t('noSource')}
          </Text>
          <View style={s.line} />
          <Text style={s.foot}>
            Demo preview. Actual Jamaat time must come from verified mosque
            data.
          </Text>
        </Card>
        <SectionTitle
          title={`${t('nearby')} · ${t('within')} ${settings.radiusKm} KM`}
        />
        {loading ? (
          <Loader />
        ) : mosques.length === 0 ? (
          <Empty
            title={t('noNearby')}
            description="Increase the search radius in Profile."
          />
        ) : (
          mosques.map(m => (
            <MosqueCard
              key={m.placeId}
              mosque={m}
              favorite={favorites.includes(m.placeId)}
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
const s = StyleSheet.create({
  header: {
    paddingTop: 18,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: { fontSize: 21, fontWeight: '800', color: COLORS.text },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 7,
  },
  locText: { fontSize: 11, color: COLORS.muted },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 17, fontWeight: '800', color: COLORS.primary },
  demo: {
    backgroundColor: COLORS.softWarning,
    padding: 9,
    borderRadius: 10,
    marginBottom: 14,
  },
  demoText: { fontSize: 10, color: '#8A641E', fontWeight: '600' },
  next: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  nextTop: { flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: { fontSize: 11, color: '#D8F1E5', fontWeight: '700' },
  prayer: { fontSize: 22, color: '#fff', fontWeight: '800', marginTop: 4 },
  time: { fontSize: 31, color: '#fff', fontWeight: '800', marginTop: 14 },
  mosque: { fontSize: 12, color: '#E0F3EA', marginTop: 3 },
  line: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,.25)',
    marginVertical: 13,
  },
  foot: { fontSize: 10, color: '#D8F1E5' },
});
