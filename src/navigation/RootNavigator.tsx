import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  ArrowLeft,
  Home,
  Heart,
  Bell,
  UserRound,
  MapPin,
  Navigation,
} from 'lucide-react-native';
import { RootStackParamList, TabParamList } from './types';
import { HomeScreen } from '../screens/HomeScreen';
import { FavoritesScreen } from '../screens/FavoritesScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MosqueNavigationScreen } from '../screens/MosqueNavigationScreen';
import { MosqueDetailsScreen } from '../screens/MosqueDetailsScreen';
import { COLORS } from '../theme';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { Screen, Button } from '../components/ui';
const Stack = createNativeStackNavigator<RootStackParamList>(),
  Tabs = createBottomTabNavigator<TabParamList>();
const navigationTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: COLORS.background },
};
function TabNav() {
  const { settings } = useApp();
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: '#87948D',
        tabBarStyle: {
          height: 65,
          paddingTop: 7,
          paddingBottom: 7,
          backgroundColor: '#fff',
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
        tabBarIcon: ({ color }) => {
          const p = { color, size: 19 };
          if (route.name === 'Home') return <Home {...p} />;
          if (route.name === 'Favorites') return <Heart {...p} />;
          if (route.name === 'Notifications') return <Bell {...p} />;
          return <UserRound {...p} />;
        },
        tabBarLabel:
          route.name === 'Home'
            ? t('home')
            : route.name === 'Favorites'
            ? t('favorites')
            : route.name === 'Notifications'
            ? t('notifications')
            : t('profile'),
      })}
    >
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="Favorites" component={FavoritesScreen} />
      <Tabs.Screen name="Notifications" component={NotificationsScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}
function LocationGate() {
  const { gateState, locationError, allowLocation, openLocationSettings } =
    useApp();
  const pending = gateState === 'checking';
  const services = gateState === 'services';
  return (
    <Screen>
      <View style={gate.art}>
        <View style={gate.icon}>
          <MapPin size={42} color={COLORS.primary} />
          <Navigation size={20} color={COLORS.primaryDark} style={gate.arrow} />
        </View>
      </View>
      <View style={gate.content}>
        <Text style={gate.title}>Find Masjids Near You</Text>
        <Text style={gate.copy}>
          We need your location to show nearby Masjids, accurate Jamat timings,
          and relevant prayer notifications.
        </Text>
        {pending ? (
          <View style={gate.pending}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={gate.hint}>Getting your location…</Text>
          </View>
        ) : null}
        {!!locationError && (
          <Text accessibilityRole="alert" style={gate.error}>
            {locationError}
          </Text>
        )}
        {!pending && (
          <Button
            title={services ? 'Try Again' : 'Allow Location Access'}
            onPress={allowLocation}
          />
        )}
        {!pending && (services || gateState === 'permission') && (
          <View style={gate.settings}>
            <Button
              title={services ? 'Open Location Settings' : 'Open Settings'}
              onPress={openLocationSettings}
              outline
            />
          </View>
        )}
      </View>
    </Screen>
  );
}
export function RootNavigator({ onReady }: { onReady: () => void }) {
  const { gateState, settingsLoaded, settings } = useApp();
  const [gateLaidOut, setGateLaidOut] = useState(false);
  const [navigationReady, setNavigationReady] = useState(false);
  const firstScreenReady =
    gateState === 'ready' ? navigationReady : gateLaidOut;

  useEffect(() => {
    // The location gate can render before the navigation container mounts.
    if (settingsLoaded && firstScreenReady) onReady();
  }, [firstScreenReady, onReady, settingsLoaded]);

  if (gateState !== 'ready')
    return (
      <View style={gate.root} onLayout={() => setGateLaidOut(true)}>
        {gateState === 'checking' ? (
          <Screen>
            <View style={gate.loading}>
              <ActivityIndicator size="large" color={COLORS.primary} />
            </View>
          </Screen>
        ) : (
          <LocationGate />
        )}
      </View>
    );
  return (
    <NavigationContainer
      theme={navigationTheme}
      onReady={() => setNavigationReady(true)}
    >
      <Stack.Navigator
        screenOptions={({ navigation }) => ({
          headerBackVisible: false,
          headerTitleAlign: 'center',
          headerTitleStyle: {
            color: COLORS.text,
            fontSize: 18,
            fontWeight: '800',
          },
          headerStyle: { backgroundColor: COLORS.background },
          headerShadowVisible: false,
          headerLeftBackgroundVisible: false,
          headerLeft: ({ canGoBack }) =>
            canGoBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => navigation.goBack()}
                style={({ pressed }) => [
                  header.back,
                  pressed && header.pressed,
                ]}
              >
                <ArrowLeft size={22} color={COLORS.primaryDark} />
              </Pressable>
            ) : null,
        })}
      >
        <Stack.Screen
          name="Tabs"
          component={TabNav}
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="MosqueDetails"
          component={MosqueDetailsScreen}
          options={{ title: STRINGS[settings.language].details }}
        />
        <Stack.Screen
          name="MosqueNavigation"
          component={MosqueNavigationScreen}
          options={{ title: 'Driving route' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
const header = StyleSheet.create({
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.softGreen,
  },
  pressed: { opacity: 0.7 },
});
const gate = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.background },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: {
    width: 142,
    height: 142,
    borderRadius: 48,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: {
    position: 'absolute',
    right: 34,
    top: 36,
    backgroundColor: COLORS.softGreen,
  },
  content: { paddingBottom: 36 },
  title: {
    fontSize: 27,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  copy: {
    fontSize: 15,
    lineHeight: 23,
    color: COLORS.muted,
    textAlign: 'center',
    marginTop: 12,
    marginBottom: 24,
  },
  hint: { color: COLORS.muted, marginTop: 12 },
  pending: { alignItems: 'center', marginBottom: 20 },
  error: {
    fontSize: 13,
    lineHeight: 19,
    color: '#A33A32',
    textAlign: 'center',
    marginBottom: 18,
  },
  settings: { marginTop: 12 },
});
