import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Config from 'react-native-config';
import MapView, { PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import {
  ChevronLeft,
  LocateFixed,
  MapPin,
  Search,
} from 'lucide-react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { LocationPickerModal } from '../components/LocationPickerModal';
import { Button } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
import {
  formatDistanceBadge,
  saveRecentLocation,
  type SelectedLocation,
} from '../services/locationSearchService';
import { getLocationDetails } from '../services/reverseGeocoding';
import { useApp } from '../store/AppContext';
import { useAppTheme, type Palette } from '../theme';
import { distanceBetweenKm } from '../utils/distanceCalculator';

type Props = NativeStackScreenProps<RootStackParamList, 'ConfirmLocation'>;

const DEFAULT_DELTA = 0.008;

function makeRegion(latitude: number, longitude: number): Region {
  return {
    latitude,
    longitude,
    latitudeDelta: DEFAULT_DELTA,
    longitudeDelta: DEFAULT_DELTA,
  };
}

export function ConfirmLocationScreen({ navigation, route }: Props) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const styles = useMemo(
    () => createStyles(colors, dark, insets.top, insets.bottom),
    [colors, dark, insets.top, insets.bottom],
  );
  const { settings, liveCoordinates, setManualLocation } = useApp();
  const mapRef = useRef<MapView>(null);
  const geocodeSeq = useRef(0);
  const skipNextRegionChange = useRef(true);

  const [selected, setSelected] = useState<SelectedLocation>(
    route.params.initialLocation,
  );
  const [resolving, setResolving] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const useGoogleProvider =
    Platform.OS === 'android'
      ? Boolean(Config.GOOGLE_MAPS_ANDROID_API_KEY)
      : true;

  const reverseLookup = useCallback(
    async (latitude: number, longitude: number) => {
      const seq = ++geocodeSeq.current;
      setResolving(true);
      try {
        const details = await getLocationDetails(
          latitude,
          longitude,
          settings.language,
        );
        if (seq !== geocodeSeq.current) return;
        const address = details?.address ?? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
        const name =
          details?.address?.split(',')[0]?.trim() ||
          details?.city ||
          'Selected location';
        setSelected({
          latitude,
          longitude,
          name,
          address,
        });
      } catch {
        if (seq !== geocodeSeq.current) return;
        setSelected(prev => ({
          ...prev,
          latitude,
          longitude,
        }));
      } finally {
        if (seq === geocodeSeq.current) {
          setResolving(false);
        }
      }
    },
    [settings.language],
  );

  useEffect(() => {
    // If initialLocation came from GPS fallback with a generic title, resolve its address.
    if (!selected.address || selected.name === 'Current location') {
      void reverseLookup(selected.latitude, selected.longitude);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRegionChangeComplete = (region: Region) => {
    if (skipNextRegionChange.current) {
      skipNextRegionChange.current = false;
      return;
    }
    if (
      Math.abs(region.latitude - selected.latitude) < 0.00005 &&
      Math.abs(region.longitude - selected.longitude) < 0.00005
    ) {
      return;
    }
    void reverseLookup(region.latitude, region.longitude);
  };

  const moveMapTo = (location: SelectedLocation, shouldLookup = false) => {
    skipNextRegionChange.current = !shouldLookup;
    setSelected(location);
    mapRef.current?.animateToRegion(
      makeRegion(location.latitude, location.longitude),
      350,
    );
    if (shouldLookup) {
      void reverseLookup(location.latitude, location.longitude);
    }
  };

  const handleGoToCurrent = () => {
    if (!liveCoordinates) return;
    moveMapTo(
      {
        latitude: liveCoordinates.latitude,
        longitude: liveCoordinates.longitude,
        name: 'Current location',
        address: 'Fetching your address…',
      },
      true,
    );
  };

  const handleConfirm = () => {
    const isNearLiveGps =
      liveCoordinates != null &&
      distanceBetweenKm(liveCoordinates, selected) < 0.08;

    if (isNearLiveGps) {
      setManualLocation(null);
    } else {
      setManualLocation(selected);
    }
    saveRecentLocation(selected).catch(() => {});
    navigation.goBack();
  };

  const distanceFromGpsKm = liveCoordinates
    ? distanceBetweenKm(liveCoordinates, selected)
    : null;
  const farBadge =
    distanceFromGpsKm !== null && distanceFromGpsKm >= 0.5
      ? formatDistanceBadge(distanceFromGpsKm)
      : null;

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <ChevronLeft size={22} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>
          Confirm map pin location
        </Text>
      </View>

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          provider={useGoogleProvider ? PROVIDER_GOOGLE : undefined}
          style={StyleSheet.absoluteFill}
          initialRegion={makeRegion(
            route.params.initialLocation.latitude,
            route.params.initialLocation.longitude,
          )}
          onRegionChangeComplete={handleRegionChangeComplete}
          showsUserLocation={Boolean(liveCoordinates)}
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
          userInterfaceStyle={dark ? 'dark' : 'light'}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search for area, street name"
          onPress={() => setSearchOpen(true)}
          style={({ pressed }) => [styles.searchBar, pressed && styles.pressed]}
        >
          <Search size={18} color={colors.muted} />
          <Text numberOfLines={1} style={styles.searchPlaceholder}>
            Search for area, street name...
          </Text>
        </Pressable>

        <View pointerEvents="none" style={styles.centerPinOverlay}>
          <View style={styles.tooltip}>
            <Text style={styles.tooltipText}>
              Move the pin to adjust your location
            </Text>
          </View>
          <View style={styles.pinShadowWrap}>
            <View style={styles.pinHead}>
              <View style={styles.pinDot} />
            </View>
            <View style={styles.pinStem} />
          </View>
        </View>

        {liveCoordinates ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to current location"
            onPress={handleGoToCurrent}
            style={({ pressed }) => [
              styles.locateBtn,
              pressed && styles.pressed,
            ]}
          >
            <LocateFixed size={16} color={colors.primary} />
            <Text style={styles.locateText}>Go to current location</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerLabel}>Selected location</Text>
        <View style={styles.addressCard}>
          <View style={styles.addressIcon}>
            {resolving ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <MapPin size={20} color={colors.primary} />
            )}
          </View>
          <View style={styles.addressText}>
            <Text numberOfLines={1} style={styles.addressTitle}>
              {selected.name}
            </Text>
            <Text numberOfLines={2} style={styles.addressSub}>
              {resolving ? 'Finding address…' : selected.address}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change location"
            onPress={() => setSearchOpen(true)}
            style={({ pressed }) => [
              styles.changeBtn,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.changeText}>Change</Text>
          </Pressable>
        </View>

        {farBadge ? (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>
              Selected location is {farBadge} away from your current location
            </Text>
          </View>
        ) : null}

        <Button title="Confirm location" onPress={handleConfirm} />
      </View>

      <LocationPickerModal
        visible={searchOpen}
        language={settings.language}
        liveCoordinates={liveCoordinates}
        onClose={() => setSearchOpen(false)}
        onSelectLocation={loc => {
          setSearchOpen(false);
          moveMapTo(loc, false);
        }}
        onUseCurrentLocation={() => {
          setSearchOpen(false);
          handleGoToCurrent();
        }}
      />
    </View>
  );
}

const createStyles = (
  colors: Palette,
  dark: boolean,
  topInset: number,
  bottomInset: number,
) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingTop: Math.max(topInset + 8, 16),
      paddingBottom: 12,
      paddingHorizontal: 16,
      backgroundColor: dark ? '#0C1310' : '#FFFFFF',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: dark ? '#1E2E27' : '#E2E8E4',
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: dark ? '#16221D' : '#F2F5F3',
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.text,
    },
    mapWrap: {
      flex: 1,
      position: 'relative',
    },
    searchBar: {
      position: 'absolute',
      top: 14,
      left: 14,
      right: 14,
      height: 46,
      borderRadius: 14,
      paddingHorizontal: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: dark ? 'rgba(13, 20, 17, 0.96)' : 'rgba(255,255,255,0.97)',
      borderWidth: 1,
      borderColor: dark ? '#24372F' : '#DCE4DF',
      shadowColor: '#000',
      shadowOpacity: dark ? 0.4 : 0.12,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 5,
    },
    searchPlaceholder: {
      flex: 1,
      fontSize: 15,
      color: colors.muted,
    },
    centerPinOverlay: {
      position: 'absolute',
      top: '50%',
      left: 0,
      right: 0,
      alignItems: 'center',
      transform: [{ translateY: -68 }],
    },
    tooltip: {
      backgroundColor: dark ? '#121815' : '#161F1B',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
      marginBottom: 8,
      shadowColor: '#000',
      shadowOpacity: 0.28,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
      elevation: 4,
    },
    tooltipText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '600',
    },
    pinShadowWrap: {
      alignItems: 'center',
    },
    pinHead: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.filled,
      borderWidth: 3,
      borderColor: '#FFFFFF',
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 5,
      shadowOffset: { width: 0, height: 3 },
      elevation: 6,
    },
    pinDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#FFFFFF',
    },
    pinStem: {
      width: 3,
      height: 16,
      backgroundColor: dark ? '#E8EEEA' : '#161F1B',
      borderBottomLeftRadius: 2,
      borderBottomRightRadius: 2,
    },
    locateBtn: {
      position: 'absolute',
      bottom: 16,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 22,
      backgroundColor: dark ? '#121B17' : '#FFFFFF',
      borderWidth: 1,
      borderColor: dark ? '#243C31' : '#DCE6E0',
      shadowColor: '#000',
      shadowOpacity: dark ? 0.45 : 0.14,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 5,
    },
    locateText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.primary,
    },
    footer: {
      backgroundColor: dark ? '#0D1411' : '#FFFFFF',
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: Math.max(bottomInset, 16),
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderTopWidth: 1,
      borderTopColor: dark ? '#1E2F28' : '#E3E9E5',
      gap: 10,
    },
    footerLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.muted,
    },
    addressCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: 14,
      backgroundColor: dark ? '#141F1B' : '#F6F8F7',
      borderWidth: 1,
      borderColor: dark ? '#23362E' : '#E2E8E4',
    },
    addressIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: dark ? '#0E3124' : '#E6F4EE',
    },
    addressText: {
      flex: 1,
      gap: 2,
    },
    addressTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.text,
    },
    addressSub: {
      fontSize: 13,
      color: colors.muted,
    },
    changeBtn: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: dark ? '#285240' : '#CBE0D6',
      backgroundColor: dark ? '#0D261D' : '#FFFFFF',
    },
    changeText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.primary,
    },
    warningBanner: {
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 10,
      backgroundColor: dark ? '#2C2414' : '#FFF6E0',
      borderWidth: 1,
      borderColor: dark ? '#55431B' : '#F0D590',
    },
    warningText: {
      fontSize: 12,
      fontWeight: '600',
      color: dark ? '#F2C96B' : '#8C6200',
    },
    pressed: {
      opacity: 0.8,
    },
  });
