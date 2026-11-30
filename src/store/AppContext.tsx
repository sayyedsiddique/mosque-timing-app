import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Linking, Platform } from 'react-native';
import { AppSettings, Language, Mosque } from '../types';
import {
  loadFavorites,
  hasSavedLocationPermission,
  loadSettings,
  saveLocationPermission,
  saveFavorites,
  saveSettings,
} from '../services/storageService';
import { getNearbyMosques } from '../services/mosqueService';
import { selectNotificationMosque } from '../services/notificationService';
import { initializeDatabase } from '../database/database';
import { useLocationTracking } from '../hooks/useLocationTracking';
import {
  Coordinates,
  getCurrentLocation,
  hasLocationPermission,
  locationFailure,
  requestLocationPermission,
} from '../services/locationService';
type GateState =
  | 'checking'
  | 'permission'
  | 'services'
  | 'unavailable'
  | 'ready';
type Ctx = {
  mosques: Mosque[];
  favorites: string[];
  settings: AppSettings;
  loading: boolean;
  toggleFavorite: (id: string) => void;
  updateLanguage: (l: Language) => void;
  updateRadius: (r: number) => void;
  toggleNotifications: () => void;
  notificationMosque: Mosque | null;
  refresh: () => Promise<void>;
  gateState: GateState;
  locationError: string;
  locationPermissionEnabled: boolean;
  coordinates: Coordinates | null;
  allowLocation: () => Promise<void>;
  openLocationSettings: () => Promise<void>;
};
const DEFAULT: AppSettings = {
  language: 'en',
  radiusKm: 1,
  notificationsEnabled: true,
};
const Context = createContext<Ctx | undefined>(undefined);
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [mosques, setMosques] = useState<Mosque[]>([]),
    [favorites, setFavorites] = useState<string[]>([]),
    [settings, setSettings] = useState(DEFAULT),
    [loading, setLoading] = useState(true),
    [gateState, setGateState] = useState<GateState>('checking'),
    [locationError, setLocationError] = useState(''),
    [locationPermissionEnabled, setLocationPermissionEnabled] = useState(false),
    [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const locate = useCallback(async (keepAppVisible = false) => {
    if (!keepAppVisible) setGateState('checking');
    setLocationError('');
    try {
      await initializeDatabase();
      const location = await getCurrentLocation();
      setCoordinates(location);
      setGateState('ready');
      setLocationPermissionEnabled(true);
      saveLocationPermission(true).catch(() => {});
      return true;
    } catch (error) {
      const failure = locationFailure(error);
      setCoordinates(null);
      setGateState(failure);
      if (failure === 'permission') {
        setLocationPermissionEnabled(false);
      }
      setLocationError(
        failure === 'services'
          ? 'Turn on device location services, then try again.'
          : failure === 'permission'
          ? 'Location access is required to use ChatMosqueFinder.'
          : 'We could not get your location. Check your signal and try again.',
      );
      return false;
    }
  }, []);
  const refresh = useCallback(async () => {
    if (gateState !== 'ready') {
      setMosques([]);
      return;
    }
    setLoading(true);
    try {
      setMosques(await getNearbyMosques(settings.radiusKm, coordinates ?? undefined));
    } catch (error) {
      console.error('[MosqueCache] Could not load nearby mosque data.', error);
    } finally {
      setLoading(false);
    }
  }, [settings.radiusKm, gateState, coordinates]);
  const allowLocation = useCallback(async () => {
    setGateState('checking');
    setLocationError('');
    try {
      // Once the user has granted location access, don't show the OS prompt
      // again if access later expires (for example, iOS "Allow Once") or is
      // disabled in Settings. Send them to Settings to restore it instead.
      if (await hasSavedLocationPermission()) {
        if (gateState === 'permission') {
          await Linking.openSettings();
          setLocationError(
            'Location access was allowed before. Turn it back on in device settings to continue.',
          );
          setGateState('permission');
          return;
        }
        await locate();
        return;
      }
      const granted = await requestLocationPermission();
      if (!granted) {
        setLocationPermissionEnabled(false);
        setGateState('permission');
        setLocationError(
          'Location access is required to show nearby Masjids. Allow it in your device settings to continue.',
        );
        return;
      }
      setLocationPermissionEnabled(true);
      await saveLocationPermission(true);
      await locate();
    } catch {
      setGateState('permission');
      setLocationError(
        'We could not request location access. Check your device settings and try again.',
      );
    }
  }, [gateState, locate]);
  const openLocationSettings = useCallback(async () => {
    if (Platform.OS === 'android' && gateState === 'services')
      await Linking.sendIntent(
        'android.settings.LOCATION_SOURCE_SETTINGS',
      ).catch(() => Linking.openSettings());
    else await Linking.openSettings();
  }, [gateState]);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await initializeDatabase();
      } catch (error) {
        console.error('[MosqueDB] Could not initialize the local mosque cache.', error);
        if (alive) {
          setLocationError('The local mosque cache could not be opened. Please retry.');
          setGateState('unavailable');
          setLoading(false);
        }
        return;
      }
      const savedPermission = await hasSavedLocationPermission();
      if (alive) {
        setLocationPermissionEnabled(savedPermission);
        if (savedPermission) setGateState('ready');
      }
      const granted = await hasLocationPermission();
      if (!alive) return;
      if (granted) await locate(savedPermission);
      else {
        setLocationPermissionEnabled(false);
        setGateState('permission');
        setLoading(false);
      }
    })().catch(error => {
      console.error('[App] Initial location setup failed.', error);
      if (alive) {
        setLocationError('We could not initialize location. Please retry.');
        setGateState('unavailable');
        setLoading(false);
      }
    });
    return () => {
      alive = false;
    };
  }, [locate]);
  const onTrackedLocation = useCallback((location: Coordinates) => {
    setCoordinates(location);
    setLocationPermissionEnabled(true);
    setGateState('ready');
    setLocationError('');
    saveLocationPermission(true).catch(() => {});
  }, []);
  const onPermissionMissing = useCallback(() => {
    setLocationPermissionEnabled(false);
    setCoordinates(null);
    setMosques([]);
    setGateState('permission');
    setLocationError('Location access is required to use ChatMosqueFinder.');
  }, []);
  const onTrackingError = useCallback((error: unknown) => {
    const failure = locationFailure(error);
    if (failure === 'permission') {
      onPermissionMissing();
      return;
    }
    console.warn('[Location] Foreground location refresh failed.', error);
  }, [onPermissionMissing]);
  useLocationTracking({
    enabled: gateState === 'ready',
    onLocation: onTrackedLocation,
    onPermissionMissing,
    onError: onTrackingError,
  });
  useEffect(() => {
    (async () => {
      const [f, s] = await Promise.all([loadFavorites(), loadSettings()]);
      setFavorites(f);
      if (s) setSettings(s);
    })();
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    saveFavorites(favorites).catch(() => {});
  }, [favorites]);
  useEffect(() => {
    saveSettings(settings).catch(() => {});
  }, [settings]);
  const toggleFavorite = useCallback(
    (id: string) =>
      setFavorites(p =>
        p.includes(id) ? p.filter(x => x !== id) : [...p, id],
      ),
    [],
  );
  const updateLanguage = useCallback(
    (language: Language) => setSettings(s => ({ ...s, language })),
    [],
  );
  const updateRadius = useCallback(
    (radiusKm: number) => setSettings(s => ({ ...s, radiusKm })),
    [],
  );
  const toggleNotifications = useCallback(
    () =>
      setSettings(s => ({
        ...s,
        notificationsEnabled: !s.notificationsEnabled,
      })),
    [],
  );
  const notificationMosque = useMemo(
    () => selectNotificationMosque(mosques, favorites, settings.radiusKm),
    [mosques, favorites, settings.radiusKm],
  );
  const value = useMemo(
    () => ({
      mosques,
      favorites,
      settings,
      loading,
      toggleFavorite,
      updateLanguage,
      updateRadius,
      toggleNotifications,
      notificationMosque,
      refresh,
      gateState,
      locationError,
      locationPermissionEnabled,
      coordinates,
      allowLocation,
      openLocationSettings,
    }),
    [
      mosques,
      favorites,
      settings,
      loading,
      toggleFavorite,
      updateLanguage,
      updateRadius,
      toggleNotifications,
      notificationMosque,
      refresh,
      gateState,
      locationError,
      locationPermissionEnabled,
      coordinates,
      allowLocation,
      openLocationSettings,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() {
  const v = useContext(Context);
  if (!v) throw new Error('useApp must be inside AppProvider');
  return v;
}
