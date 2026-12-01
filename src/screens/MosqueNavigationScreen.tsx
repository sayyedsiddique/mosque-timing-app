import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Config from 'react-native-config';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { MapPin, Navigation } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  getDrivingRoute,
  OfflineRouteError,
  RouteEndpointUnavailableError,
  validCoordinates,
} from '../api/routeApis/drivingRoute';
import { Button } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import { COLORS } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'MosqueNavigation'>;
type RouteState =
  | { status: 'loading' }
  | { status: 'error'; message: string; retryable?: boolean }
  | {
      status: 'ready';
      route: NonNullable<Awaited<ReturnType<typeof getDrivingRoute>>>;
    };

export function MosqueNavigationScreen({ route }: Props) {
  const { origin, destination } = route.params;
  const { name, address, latitude, longitude } = destination;
  const target = useMemo(
    () => ({ latitude, longitude }),
    [latitude, longitude],
  );
  const map = useRef<MapView>(null);
  const { bottom } = useSafeAreaInsets();
  const [mapReady, setMapReady] = useState(false);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const [attempt, setAttempt] = useState(0);
  const [launchFailed, setLaunchFailed] = useState(false);
  const [state, setState] = useState<RouteState>({ status: 'loading' });
  const hasMapKey = Boolean(
    Platform.OS === 'ios'
      ? Config.GOOGLE_MAPS_IOS_API_KEY
      : Config.GOOGLE_MAPS_ANDROID_API_KEY,
  );
  const coordinateError = !validCoordinates(origin)
    ? 'Your current location is unavailable. Go back and try again after your location updates.'
    : !validCoordinates(target)
    ? 'This mosque does not have valid map coordinates.'
    : undefined;
  const setupError =
    coordinateError ??
    (hasMapKey ? undefined : 'Google Maps is unavailable in this build.');
  const drivingRoute = state.status === 'ready' ? state.route : undefined;

  useEffect(() => {
    if (setupError || !origin) return;
    const controller = new AbortController();
    getDrivingRoute(origin, target, controller.signal)
      .then(result => {
        if (controller.signal.aborted) return;
        setState(
          result
            ? { status: 'ready', route: result }
            : { status: 'error', message: 'No driving route was found.' },
        );
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        if (error instanceof RouteEndpointUnavailableError) {
          setState({
            status: 'error',
            message: 'The server hasn’t enabled in-app driving routes.',
            retryable: false,
          });
          return;
        }
        setState({
          status: 'error',
          message:
            error instanceof OfflineRouteError
              ? 'You’re offline. Check your internet connection and try again.'
              : 'The driving route could not be loaded. Please try again.',
        });
      });
    return () => controller.abort();
  }, [origin, target, setupError, attempt]);

  useEffect(() => {
    if (!mapReady || !mapSize.width || !mapSize.height || !origin) return;
    const padding = Math.min(48, Math.min(mapSize.width, mapSize.height) / 4);
    map.current?.fitToCoordinates(
      [origin, ...(drivingRoute?.points ?? []), target],
      {
        edgePadding: {
          top: padding,
          left: padding,
          bottom: padding,
          right: padding,
        },
        animated: true,
      },
    );
  }, [mapReady, mapSize, origin, target, drivingRoute]);

  async function openGoogleMaps() {
    if (!validCoordinates(origin) || !validCoordinates(target)) return;
    const start = encodeURIComponent(`${origin.latitude},${origin.longitude}`);
    const end = encodeURIComponent(`${target.latitude},${target.longitude}`);
    setLaunchFailed(false);
    try {
      await Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&origin=${start}&destination=${end}&travelmode=driving&dir_action=navigate`,
      );
    } catch {
      setLaunchFailed(true);
    }
  }

  return (
    <View style={styles.screen}>
      {!setupError && origin && (
        <MapView
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          initialRegion={{
            ...origin,
            latitudeDelta: 0.02,
            longitudeDelta: 0.02,
          }}
          onMapReady={() => setMapReady(true)}
          onLayout={({
            nativeEvent: {
              layout: { width, height },
            },
          }) =>
            setMapSize(previous =>
              previous.width === width && previous.height === height
                ? previous
                : { width, height },
            )
          }
        >
          <Marker
            coordinate={origin}
            title="Your starting location"
            pinColor={COLORS.primary}
          />
          <Marker
            coordinate={target}
            title={name}
            description={address}
            pinColor="#B33E34"
          />
          {drivingRoute && (
            <Polyline
              coordinates={drivingRoute.points}
              strokeColor="#246BC4"
              strokeWidth={5}
            />
          )}
        </MapView>
      )}
      <View style={[styles.panel, { paddingBottom: Math.max(16, bottom) }]}>
        <View style={styles.stop}>
          <Navigation size={18} color={COLORS.primary} />
          <Text style={styles.body}>Your starting location</Text>
        </View>
        <View style={styles.stop}>
          <MapPin size={18} color="#B33E34" />
          <View style={styles.destination}>
            <Text style={styles.title}>{name}</Text>
            <Text style={styles.body}>{address}</Text>
          </View>
        </View>
        {setupError ? (
          <Text accessibilityRole="alert" style={styles.body}>
            {setupError}
          </Text>
        ) : state.status === 'error' ? (
          <>
            <Text accessibilityRole="alert" style={styles.body}>
              {state.message}
            </Text>
            {state.retryable !== false && (
              <Button
                title="Retry route"
                outline
                onPress={() => {
                  setState({ status: 'loading' });
                  setAttempt(value => value + 1);
                }}
              />
            )}
          </>
        ) : state.status === 'loading' ? (
          <View style={styles.loading} accessibilityLiveRegion="polite">
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.body}>Calculating driving route…</Text>
          </View>
        ) : (
          <Text style={styles.summary}>
            {state.route.distanceMeters < 1000
              ? `${state.route.distanceMeters} m`
              : `${(state.route.distanceMeters / 1000).toFixed(1)} km`}
            {' · '}
            {state.route.durationSeconds > 0 && state.route.durationSeconds < 60
              ? '<1 min'
              : `${Math.ceil(state.route.durationSeconds / 60)} min`}
            {' estimated'}
          </Text>
        )}
        {!coordinateError && (
          <Button title="Open in Google Maps" onPress={openGoogleMaps} />
        )}
        {launchFailed && (
          <Text accessibilityRole="alert" style={styles.body}>
            Could not open Google Maps. Please try again.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  map: { flex: 1 },
  panel: { padding: 16, gap: 8, backgroundColor: COLORS.background },
  stop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  destination: { flex: 1, gap: 3 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  body: { color: COLORS.muted, fontSize: 14 },
  summary: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
