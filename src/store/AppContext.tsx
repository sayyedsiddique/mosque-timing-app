import { nearestJamaat } from '../utils/nextJamaat';
import { useJamaatClock } from '../hooks/useJamaatClock';
import { useRegistration } from '../hooks/useRegistration';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  useJourneyLocation,
  useArrivalRecovery,
} from '../hooks/useJourneyLocation';
import { createJourneyTracker, type Fix } from '../utils/journey';
import {
  Alert,
  Linking,
  NativeModules,
  PermissionsAndroid,
  Platform,
} from 'react-native';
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
import { useNearbyMosques } from '../hooks/useNearbyMosques';
import { queryClient } from '../config/queryClient';
import { useJamaatPermission } from '../hooks/useJamaatPermission';
import { useJamaatNotifications } from '../hooks/useJamaatNotifications';
import {
  resolveJamaatSettings,
  type RemindBeforeMinutes,
  type ReminderDurationSeconds,
} from '../utils/jamaatSettings';
import { stopActiveJamaatReminder } from '../services/notificationService';
import { initializeDatabase } from '../database/database';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useLocationTracking } from '../hooks/useLocationTracking';
import {
  Coordinates,
  getCurrentLocation,
  hasLocationPermission,
  locationFailure,
  requestLocationPermission,
} from '../services/locationService';
import type { SelectedLocation } from '../services/locationSearchService';
type GateState =
  | 'checking'
  | 'permission'
  | 'offline'
  | 'services'
  | 'unavailable'
  | 'ready';
type Ctx = {
  registration: ReturnType<typeof useRegistration>;
  mosques: Mosque[];
  favorites: string[];
  settings: AppSettings;
  settingsLoaded: boolean;
  loading: boolean;
  toggleFavorite: (id: string) => void;
  updateTheme: (mode: ThemeMode) => void;
  updateLanguage: (l: Language) => void;
  updateRadius: (r: number) => void;
  toggleJamaat: (enabled: boolean) => void;
  toggleNotifications: (enabled: boolean) => void;
  toggleReminderSound: (enabled: boolean) => void;
  toggleReminderVibration: (enabled: boolean) => void;
  toggleSilentModeAlarm: (enabled: boolean) => void;
  updateReminderDuration: (seconds: ReminderDurationSeconds) => void;
  updateRemindBeforeMinutes: (minutes: RemindBeforeMinutes) => void;
  toggleCriticalAlerts: (enabled: boolean) => void;
  alarmSettings: ReturnType<typeof resolveJamaatSettings>;
  travelling: boolean;
  arrival: ReturnType<typeof useArrivalRecovery>;
  notificationPermission: ReturnType<typeof useJamaatPermission>['permission'];
  manageNotificationPermission: () => Promise<void>;
  notificationMosque: Mosque | null;
  refresh: () => Promise<void>;
  gateState: GateState;
  locationError: string;
  locationPermissionEnabled: boolean;
  coordinates: Coordinates | null;
  liveCoordinates: Coordinates | null;
  manualLocation: SelectedLocation | null;
  setManualLocation: (location: SelectedLocation | null) => void;
  allowLocation: () => Promise<void>;
  openLocationSettings: () => Promise<void>;
};
function checkBackgroundAccess() {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 29) {
    const permission =
      PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION;
    PermissionsAndroid.check(permission)
      .then(granted => {
        if (granted) return;
        Alert.alert(
          'Background geofences',
          'Choose “Allow all the time” in Location permissions to detect area changes in the background. Without it, travel detection uses periodic location checks while the service runs.',
          [
            { text: 'Skip', style: 'cancel' },
            {
              text: 'Continue',
              onPress: () => {
                if (Number(Platform.Version) === 29)
                  PermissionsAndroid.request(permission).catch(() => {});
                else Linking.openSettings().catch(() => {});
              },
            },
          ],
        );
      })
      .catch(() => {});
  }
}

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
}: {
  children: React.ReactNode;
  launchComplete?: boolean;
}) {
  const registration = useRegistration();
  const [favorites, setFavorites] = useState<string[]>([]),
    [settings, setSettings] = useState(DEFAULT),
    [gateState, setGateState] = useState<GateState>('checking'),
    [locationError, setLocationError] = useState(''),
    [locationPermissionEnabled, setLocationPermissionEnabled] = useState(false),
    [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [manualLocation, setManualLocationState] =
    useState<SelectedLocation | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [travelling, setTravelling] = useState<boolean | null>(null);
  const alarmSettings = useMemo(
    () => resolveJamaatSettings(settings),
    [settings],
  );
  const {
    permission: notificationPermission,
    managePermission: manageNotificationPermission,
  } = useJamaatPermission(
    launchComplete &&
      settingsLoaded &&
      gateState === 'ready' &&
      settings.notificationsEnabled,
    alarmSettings,
  );
  const journeyEligible =
    launchComplete &&
    settingsLoaded &&
    settings.notificationsEnabled &&
    (notificationPermission === 'allowed' || notificationPermission === 'exact-alarm') &&
    gateState === 'ready';
  const [journeyFailed, setJourneyFailed] = useState(false);
  const monitor = journeyEligible && !journeyFailed;
  useEffect(() => {
    if (!journeyEligible) setJourneyFailed(false);
  }, [journeyEligible]);
  useEffect(() => {
    if (!monitor || settings.journeyMonitoring === true) return;
    setSettings(s => ({ ...s, journeyMonitoring: true }));
    Alert.alert(
      'Travel detection',
      'While notifications are on, SalahLink uses precise location even when closed to pause reminders during travel. When you change areas or arrive, it sends your location to our server to find nearby mosques. You can stop background detection by turning off Notifications in Profile.',
      [{ text: 'OK', onPress: checkBackgroundAccess }],
    );
  }, [monitor, settings.journeyMonitoring]);
  const failed = useCallback(() => {
    setJourneyFailed(true);
    Alert.alert(
      'Travel detection unavailable',
      'Check precise location access and try again.',
    );
  }, []);
  const [localLookup, setLocalLookup] = useState<Coordinates | null>(null);
  const track = useMemo(
    () =>
      createJourneyTracker(
        monitor
          ? fence => NativeModules.JourneyLocation.setFence(fence)
          : undefined,
      ),
    [monitor],
  );
  const onFix = useCallback(
    (fix: Fix, manual = false) => {
      const action = track(fix, Date.now(), manual);
      switch (action) {
        case 'local':
          setLocalLookup({ latitude: fix.latitude, longitude: fix.longitude });
          break;
        case 'pause':
          setLocalLookup(null);
          setTravelling(true);
          break;
        case 'publish':
          setLocalLookup(null);
          setCoordinates({
            latitude: fix.latitude,
            longitude: fix.longitude,
            accuracy: fix.accuracy,
          });
          setTravelling(false);
          break;
      }
      return action;
    },
    [track],
  );
  useJourneyLocation(monitor, onFix, failed);
  const paused = monitor && travelling === true;
  const arrival = useArrivalRecovery(paused, onFix);
  const waitingForFix = monitor && travelling === null;
  useEffect(() => {
    if (!monitor) {
      setTravelling(null);
      setLocalLookup(null);
    }
  }, [monitor]);
  const nearbyLocation =
    !settingsLoaded || waitingForFix
      ? null
      : paused
      ? localLookup
      : coordinates;
  const { data, refetch, isLoading } = useNearbyMosques(
    gateState === 'ready' && settingsLoaded ? nearbyLocation : null,
    settings.radiusKm,
    queryClient,
  );
  const mosques = useMemo(() => data ?? [], [data]);
  const loading = gateState === 'checking' || isLoading;
  const refresh = useCallback(async () => {
    if (!paused && gateState === 'ready' && nearbyLocation) await refetch();
  }, [gateState, nearbyLocation, refetch, paused]);
  const { isOffline, checkConnection } = useNetworkStatus();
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
      // A network location provider can fail even with precise access granted.
      // Keep successful offline fixes usable for cached nearby data.
      if (failure !== 'permission' && !(await checkConnection())) {
        setGateState('offline');
        return false;
      }
      setGateState(failure);
      if (failure === 'permission') {
        setLocationPermissionEnabled(false);
      }
      setLocationError(
        failure === 'services'
          ? 'Turn on device location services, then try again.'
          : failure === 'permission'
          ? 'Location access is required to use SalahLink.'
          : 'We could not get your location. Check your signal and try again.',
      );
      return false;
    }
  }, [checkConnection]);
  useEffect(() => {
    if (gateState === 'offline' && !isOffline) {
      locate();
    }
  }, [gateState, isOffline, locate]);
  const allowLocation = useCallback(async () => {
    if (gateState === 'offline') {
      // Updating network state triggers the same retry as a reconnect event.
      await checkConnection();
      return;
    }
    setGateState('checking');
    setLocationError('');
    try {
      // iOS checks live authorization, including expired Allow Once grants.
      if (Platform.OS !== 'ios' && (await hasSavedLocationPermission())) {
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
      if (Platform.OS !== 'ios') await saveLocationPermission(true);
      await locate();
    } catch {
      setGateState('permission');
      setLocationError(
        'We could not request location access. Check your device settings and try again.',
      );
    }
  }, [checkConnection, gateState, locate]);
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
      }
    })().catch(error => {
      console.error('[App] Initial location setup failed.', error);
      if (alive) {
        setLocationError('We could not initialize location. Please retry.');
        setGateState('unavailable');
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
    setGateState('permission');
    setLocationError('Location access is required to use SalahLink.');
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
    enabled: gateState === 'ready' && !monitor,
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
  const setManualLocation = useCallback(
    (location: SelectedLocation | null) => setManualLocationState(location),
    [],
  );
  const updateRadius = useCallback(
    (radiusKm: number) => setSettings(s => ({ ...s, radiusKm })),
    [],
  );
  const toggleJamaat = useCallback((enabled: boolean) => {
    setSettings(s => ({ ...s, jamaatEnabled: enabled }));
    if (!enabled) void stopActiveJamaatReminder();
  }, []);
  const toggleNotifications = useCallback((enabled: boolean) => {
    setSettings(s => ({ ...s, notificationsEnabled: enabled }));
    if (!enabled) void stopActiveJamaatReminder();
  }, []);
  const toggleReminderSound = useCallback(
    (enabled: boolean) =>
      setSettings(s => ({ ...s, reminderSoundEnabled: enabled })),
    [],
  );
  const toggleReminderVibration = useCallback(
    (enabled: boolean) =>
      setSettings(s => ({ ...s, reminderVibrationEnabled: enabled })),
    [],
  );
  const toggleSilentModeAlarm = useCallback(
    (enabled: boolean) =>
      setSettings(s => ({ ...s, silentModeAlarmEnabled: enabled })),
    [],
  );
  const updateReminderDuration = useCallback(
    (seconds: ReminderDurationSeconds) =>
      setSettings(s => ({ ...s, reminderDurationSeconds: seconds })),
    [],
  );
  const updateRemindBeforeMinutes = useCallback(
    (minutes: RemindBeforeMinutes) =>
      setSettings(s => ({ ...s, remindBeforeMinutes: minutes })),
    [],
  );
  const toggleCriticalAlerts = useCallback(
    (enabled: boolean) =>
      setSettings(s => ({ ...s, criticalAlertsEnabled: enabled })),
    [],
  );
  const now = useJamaatClock();
  // Preserve longer-range scheduling when no Jamaat is shown for today or tomorrow.
  const selected = useMemo(
    () => data && (nearestJamaat(data, now)?.mosque ?? data[0] ?? null),
    [data, now],
  );
  const currentSource = useMemo(
    () => (selected === undefined ? undefined : { mosque: selected }),
    [selected],
  );
  const notificationMosque = paused ? null : selected ?? null;
  const remindersUnavailable =
    paused ||
    settings.jamaatEnabled === false ||
    !settings.notificationsEnabled ||
    (gateState !== 'checking' && gateState !== 'ready');
  const reminderSource = remindersUnavailable
    ? NO_NOTIFICATION_SOURCE
    : currentSource;
  useJamaatNotifications(
    settingsLoaded ? reminderSource : undefined,
    notificationPermission,
    !settings.notificationsEnabled,
    alarmSettings,
  );
  const activeCoordinates = useMemo<Coordinates | null>(
    () =>
      manualLocation
        ? {
            latitude: manualLocation.latitude,
            longitude: manualLocation.longitude,
          }
        : nearbyLocation,
    [manualLocation, nearbyLocation],
  );
  const value = useMemo(
    () => ({
      registration,
      mosques,
      favorites,
      settings,
      settingsLoaded,
      loading,
      toggleFavorite,
      updateTheme,
      updateLanguage,
      updateRadius,
      toggleJamaat,
      toggleNotifications,
      toggleReminderSound,
      toggleReminderVibration,
      toggleSilentModeAlarm,
      updateReminderDuration,
      updateRemindBeforeMinutes,
      toggleCriticalAlerts,
      alarmSettings,
      notificationPermission,
      manageNotificationPermission,
      notificationMosque,
      refresh,
      gateState,
      locationError,
      locationPermissionEnabled,
      coordinates: activeCoordinates,
      liveCoordinates: nearbyLocation,
      manualLocation,
      setManualLocation,
      travelling: paused,
      arrival,
      allowLocation,
      openLocationSettings,
    }),
    [
      registration,
      mosques,
      favorites,
      settings,
      settingsLoaded,
      loading,
      toggleFavorite,
      updateTheme,
      updateLanguage,
      updateRadius,
      toggleJamaat,
      toggleNotifications,
      toggleReminderSound,
      toggleReminderVibration,
      toggleSilentModeAlarm,
      updateReminderDuration,
      updateRemindBeforeMinutes,
      toggleCriticalAlerts,
      alarmSettings,
      notificationPermission,
      manageNotificationPermission,
      notificationMosque,
      refresh,
      gateState,
      locationError,
      locationPermissionEnabled,
      activeCoordinates,
      nearbyLocation,
      manualLocation,
      setManualLocation,
      arrival,
      paused,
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
