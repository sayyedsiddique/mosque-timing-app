import { useRegistration } from '../hooks/useRegistration';
import type { CreateUser } from '../api/userApis/registration';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Linking, Platform } from 'react-native';
import { ThemeContext, type ThemeMode } from '../theme';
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
import { useJamaatPermission } from '../hooks/useJamaatPermission';
import { useJamaatNotifications } from '../hooks/useJamaatNotifications';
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
  registration: ReturnType<typeof useRegistration>;
  mosques: Mosque[];
  setMosques: React.Dispatch<React.SetStateAction<Mosque[]>>;
  favorites: string[];
  settings: AppSettings;
  settingsLoaded: boolean;
  loading: boolean;
  toggleFavorite: (id: string) => void;
  updateTheme: (mode: ThemeMode) => void;
  updateLanguage: (l: Language) => void;
  updateRadius: (r: number) => void;
  toggleNotifications: (enabled: boolean) => void;
  notificationPermission: ReturnType<typeof useJamaatPermission>['permission'];
  manageNotificationPermission: () => Promise<void>;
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
  themeMode: 'dark',
  radiusKm: 1,
  notificationsEnabled: true,
};
const NO_NOTIFICATION_SOURCE = { mosque: null };
const Context = createContext<Ctx | undefined>(undefined);
export function AppProvider({
  children,
  launchComplete = true,
  createUser,
}: {
  children: React.ReactNode;
  launchComplete?: boolean;
  createUser?: CreateUser;
}) {
  const registration = useRegistration(createUser);
  const [mosques, setMosques] = useState<Mosque[]>([]),
    [favorites, setFavorites] = useState<string[]>([]),
    [settings, setSettings] = useState(DEFAULT),
    [loading, setLoading] = useState(true),
    [gateState, setGateState] = useState<GateState>('checking'),
    [locationError, setLocationError] = useState(''),
    [locationPermissionEnabled, setLocationPermissionEnabled] = useState(false),
    [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [notificationSource, setNotificationSource] = useState<{
    coordinates: Coordinates;
    radiusKm: number;
    mosque: Mosque | null;
  }>();
  const notificationRefresh = useRef(0);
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
    const request = ++notificationRefresh.current;
    if (gateState !== 'ready') {
      setMosques([]);
      return;
    }
    setLoading(true);
    let nearby: Mosque[] = [];
    try {
      nearby = await getNearbyMosques(
        settings.radiusKm,
        coordinates ?? undefined,
      );
      setMosques(nearby);
    } catch (error) {
      console.error('[MosqueCache] Could not load nearby mosque data.', error);
    } finally {
      if (coordinates && request === notificationRefresh.current) {
        // The repository already orders nearby mosques by distance.
        setNotificationSource({
          coordinates,
          radiusKm: settings.radiusKm,
          mosque: nearby[0] ?? null,
        });
      }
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
        console.error(
          '[MosqueDB] Could not initialize the local mosque cache.',
          error,
        );
        if (alive) {
          setLocationError(
            'The local mosque cache could not be opened. Please retry.',
          );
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
  const onTrackingError = useCallback(
    (error: unknown) => {
      const failure = locationFailure(error);
      if (failure === 'permission') {
        onPermissionMissing();
        return;
      }
      console.warn('[Location] Foreground location refresh failed.', error);
    },
    [onPermissionMissing],
  );
  useLocationTracking({
    enabled: gateState === 'ready',
    onLocation: onTrackedLocation,
    onPermissionMissing,
    onError: onTrackingError,
  });
  useEffect(() => {
    (async () => {
      try {
        const [f, s] = await Promise.all([loadFavorites(), loadSettings()]);
        setFavorites(f);
        if (s)
          setSettings({
            ...s,
            themeMode: s.themeMode === 'light' ? 'light' : 'dark',
          });
      } catch (error) {
        console.warn('[App] Could not load local preferences.', error);
      } finally {
        setSettingsLoaded(true);
      }
    })();
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    saveFavorites(favorites).catch(() => {});
  }, [favorites]);
  useEffect(() => {
    if (settingsLoaded) saveSettings(settings).catch(() => {});
  }, [settings, settingsLoaded]);
  const toggleFavorite = useCallback(
    (id: string) =>
      setFavorites(p =>
        p.includes(id) ? p.filter(x => x !== id) : [...p, id],
      ),
    [],
  );
  const updateTheme = useCallback(
    (themeMode: ThemeMode) => setSettings(s => ({ ...s, themeMode })),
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
    (enabled: boolean) =>
      setSettings(s => ({ ...s, notificationsEnabled: enabled })),
    [],
  );
  const currentSource =
    gateState === 'ready' &&
    notificationSource?.coordinates === coordinates &&
    notificationSource?.radiusKm === settings.radiusKm
      ? notificationSource
      : undefined;
  const notificationMosque = currentSource?.mosque ?? null;
  const remindersUnavailable =
    !settings.notificationsEnabled ||
    (gateState !== 'checking' && gateState !== 'ready');
  const reminderSource = remindersUnavailable
    ? NO_NOTIFICATION_SOURCE
    : currentSource;
  const {
    permission: notificationPermission,
    managePermission: manageNotificationPermission,
  } = useJamaatPermission(
    launchComplete && settingsLoaded && settings.notificationsEnabled,
  );
  useJamaatNotifications(
    settingsLoaded ? reminderSource : undefined,
    notificationPermission === 'allowed',
  );
  const value = useMemo(
    () => ({
      registration,
      mosques,
      setMosques,
      favorites,
      settings,
      settingsLoaded,
      loading,
      toggleFavorite,
      updateTheme,
      updateLanguage,
      updateRadius,
      toggleNotifications,
      notificationPermission,
      manageNotificationPermission,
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
      registration,
      mosques,
      setMosques,
      favorites,
      settings,
      settingsLoaded,
      loading,
      toggleFavorite,
      updateTheme,
      updateLanguage,
      updateRadius,
      toggleNotifications,
      notificationPermission,
      manageNotificationPermission,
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
  return (
    <Context.Provider value={value}>
      <ThemeContext.Provider value={settings.themeMode}>
        {children}
      </ThemeContext.Provider>
    </Context.Provider>
  );
}
export function useApp() {
  const v = useContext(Context);
  if (!v) throw new Error('useApp must be inside AppProvider');
  return v;
}
