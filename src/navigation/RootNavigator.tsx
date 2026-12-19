import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  getFocusedRouteNameFromRoute,
  type LinkingOptions,
} from '@react-navigation/native';
import {
  flushPendingMosqueNavigation,
  navigationRef,
  setNotificationNavigationReady,
} from './notificationNavigation';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import {
  ArrowLeft,
  Home,
  Heart,
  History,
  UserRound,
  MapPin,
  Navigation,
} from 'lucide-react-native';
import { RootStackParamList, TabParamList } from './types';
import { HomeScreen } from '../screens/HomeScreen';
import { FavoritesScreen } from '../screens/FavoritesScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { HistoryScreen } from '../screens/HistoryScreen';
import { HistoryDetailsScreen } from '../screens/HistoryDetailsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { MosqueNavigationScreen } from '../screens/MosqueNavigationScreen';
import { MosqueDetailsScreen } from '../screens/MosqueDetailsScreen';
import { MosqueTabBar } from '../components/navigation/MosqueTabBar';
import { useAppTheme, type Palette } from '../theme';
import { useApp } from '../store/AppContext';
import { STRINGS } from '../i18n/translations';
import { Screen, Button } from '../components/ui';
const Stack = createNativeStackNavigator<RootStackParamList>(),
  Tabs = createBottomTabNavigator<TabParamList>();
const tabTransition = {
  animation: 'timing',
  config: { duration: 320, easing: Easing.out(Easing.cubic) },
} satisfies BottomTabNavigationOptions['transitionSpec'];

function TabNav() {
  const { settings } = useApp();
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let waitingForInitialValue = true;
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      enabled => {
        waitingForInitialValue = false;
        setReduceMotion(enabled);
      },
    );

    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (waitingForInitialValue) setReduceMotion(enabled);
      })
      .catch(() => {});

    return () => {
      waitingForInitialValue = false;
      subscription.remove();
    };
  }, []);

  const renderTabBar = React.useCallback(
    (props: BottomTabBarProps) => (
      <MosqueTabBar {...props} reduceMotion={reduceMotion} />
    ),
    [reduceMotion],
  );

  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  return (
    <Tabs.Navigator
      safeAreaInsets={{ bottom: 0, left: 0, right: 0 }}
      tabBar={renderTabBar}
      screenOptions={({ route }) => ({
        headerShown: false,
        animation: reduceMotion ? 'none' : 'shift',
        transitionSpec: reduceMotion ? undefined : tabTransition,
        tabBarIcon: ({ color, size }) => {
          const p = { color, size: size ?? 21, strokeWidth: 1.8 };
          if (route.name === 'Home') return <Home {...p} />;
          if (route.name === 'Favorites') return <Heart {...p} />;
          if (route.name === 'History') return <History {...p} />;
          return <UserRound {...p} />;
        },
        tabBarLabel:
          route.name === 'Home'
            ? t('home')
            : route.name === 'Favorites'
            ? t('favorites')
            : route.name === 'History'
            ? t('history')
            : t('profile'),
      })}
    >
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="Favorites" component={FavoritesScreen} />
      <Tabs.Screen name="History" component={HistoryScreen} />
      <Tabs.Screen name="Profile" component={ProfileScreen} />
    </Tabs.Navigator>
  );
}
function LocationGate() {
  const { colors } = useAppTheme();
  const gate = React.useMemo(() => createGateStyles(colors), [colors]);
  const { gateState, locationError, allowLocation, openLocationSettings } =
    useApp();
  const pending = gateState === 'checking';
  const services = gateState === 'services';
  return (
    <Screen>
      <View style={gate.art}>
        <View style={gate.icon}>
          <MapPin size={42} color={colors.primary} />
          <Navigation size={20} color={colors.primaryDark} style={gate.arrow} />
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
            <ActivityIndicator color={colors.primary} />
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
const LINKING: LinkingOptions<RootStackParamList> = {
  prefixes: ['chatmosquefinder://'],
  config: {
    screens: {
      MosqueDetails: 'mosque/:placeId',
      Notifications: 'notifications',
    },
  },
};

export function RootNavigator({ onReady }: { onReady: () => void }) {
  const { colors, mode } = useAppTheme();
  const gate = React.useMemo(() => createGateStyles(colors), [colors]);
  const navigationTheme = React.useMemo(() => {
    const base = mode === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.danger,
      },
    };
  }, [colors, mode]);
  const { gateState, settingsLoaded, settings } = useApp();
  const [gateLaidOut, setGateLaidOut] = useState(false);
  const [navigationReady, setNavigationReady] = useState(false);
  const firstScreenReady =
    gateState === 'ready' ? navigationReady : gateLaidOut;

  useEffect(() => {
    // The location gate can render before the navigation container mounts.
    if (settingsLoaded && firstScreenReady) onReady();
  }, [firstScreenReady, onReady, settingsLoaded]);

  useEffect(() => {
    setNotificationNavigationReady(gateState === 'ready' && navigationReady);
    return () => setNotificationNavigationReady(false);
  }, [gateState, navigationReady]);

  if (gateState !== 'ready')
    return (
      <View style={gate.root} onLayout={() => setGateLaidOut(true)}>
        {gateState === 'checking' ? (
          <Screen>
            <View style={gate.loading}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          </Screen>
        ) : (
          <LocationGate />
        )}
      </View>
    );
  return (
    <NavigationContainer
      ref={navigationRef}
      linking={LINKING}
      theme={navigationTheme}
      onReady={() => {
        setNavigationReady(true);
        flushPendingMosqueNavigation();
      }}
    >
      <Stack.Navigator
        screenOptions={({ navigation }) => ({
          statusBarStyle: mode === 'dark' ? 'light' : 'dark',
          headerBackVisible: false,
          headerTitleAlign: 'center',
          headerTitleStyle: {
            color: colors.text,
            fontSize: 18,
            fontWeight: '800',
          },
          headerStyle: { backgroundColor: colors.background },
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
                  { backgroundColor: colors.softGreen },
                  pressed && header.pressed,
                ]}
              >
                <ArrowLeft size={22} color={colors.primaryDark} />
              </Pressable>
            ) : null,
        })}
      >
        <Stack.Screen
          name="Tabs"
          component={TabNav}
          options={({ route }) => {
            const activeTab = getFocusedRouteNameFromRoute(route) ?? 'Home';
            return {
              headerShown: false,
              statusBarStyle:
                activeTab === 'Home' || mode === 'dark' ? 'light' : 'dark',
            };
          }}
        />
        <Stack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{ title: STRINGS[settings.language].notifications }}
        />
        <Stack.Screen
          name="MosqueDetails"
          component={MosqueDetailsScreen}
          options={{ title: STRINGS[settings.language].details }}
        />
        <Stack.Screen
          name="HistoryDetails"
          component={HistoryDetailsScreen}
          options={{ title: STRINGS[settings.language].historyDetails }}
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
  },
  pressed: { opacity: 0.7 },
});
const createGateStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    icon: {
      width: 142,
      height: 142,
      borderRadius: 48,
      backgroundColor: colors.softGreen,
      alignItems: 'center',
      justifyContent: 'center',
    },
    arrow: {
      position: 'absolute',
      right: 34,
      top: 36,
      backgroundColor: colors.softGreen,
    },
    content: { paddingBottom: 36 },
    title: {
      fontSize: 27,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
    },
    copy: {
      fontSize: 15,
      lineHeight: 23,
      color: colors.muted,
      textAlign: 'center',
      marginTop: 12,
      marginBottom: 24,
    },
    hint: { color: colors.muted, marginTop: 12 },
    pending: { alignItems: 'center', marginBottom: 20 },
    error: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
      textAlign: 'center',
      marginBottom: 18,
    },
    settings: { marginTop: 12 },
  });
