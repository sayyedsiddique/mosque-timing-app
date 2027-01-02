import React, { useEffect, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { discardTimetablePreview } from '../services/timetablePhoto';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import Share from 'react-native-share';
import { captureRef } from 'react-native-view-shot';
import {
  Heart,
  MapPin,
  Navigation,
  Upload,
  Camera,
  CalendarDays,
  Share2,
  Pencil,
  AlertTriangle,
  X,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Card, Button } from '../components/ui';
import {
  EmptyState,
  LoadingState,
  OfflineState,
  SuccessModal,
} from '../components/states';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useApp } from '../store/AppContext';
import { UserRegistrationModal } from '../components/UserRegistrationModal';
import type {
  RegistrationInput,
  RegistrationSession,
} from '../api/userApis/registration';
import { queryClient } from '../config/queryClient';
import { contributionHistoryKey } from '../services/contributionHistory';
import {
  buildPrayerTimingPayload,
  getPrayerTimingValidationIssues,
  type PrayerTimingValidationIssue,
} from '../utils/prayerTimingSubmission';
import { Mosque, UpdateMosquePrayerTimingsPayload } from '../types';
import { useAppTheme, RADIUS, type Palette } from '../theme';
import { RootStackParamList } from '../navigation/types';
import { STRINGS } from '../i18n/translations';
import { useJamaatClock } from '../hooks/useJamaatClock';
import {
  formatPrayerTime,
  formatPrayerMinutes,
  localTime,
  nextJamaat,
  prayerMinutes,
} from '../utils/nextJamaat';
import { PRAYERS } from '../utils/prayerConfig';
import {
  ExtractedPrayerTiming,
  applyAzaanDefaults,
  getOcrLines,
  parsePrayerTimings,
} from '../utils/prayerTimingParser';
import {
  updateMosquePrayerTimingsApi,
  uploadMosqueImage,
} from '../api/mosqueApis/mosqueApis';
import { openGoogleMapsDirections } from '../utils/openGoogleMapsDirections';
import { validCoordinates } from '../api/routeApis/drivingRoute';

const ERROR_ILLUSTRATION = require('../assets/images/states/error_warning.png');
const OUTDATED_TIMINGS_DAYS = 10;
const MS_PER_DAY = 86_400_000;

function parseEffectiveDate(effectiveFrom?: string) {
  const match = effectiveFrom?.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day, utcDate };
}

function formatEffectiveDate(effectiveFrom?: string): string | null {
  const parsed = parseEffectiveDate(effectiveFrom);
  if (!parsed) return null;
  const dd = String(parsed.day).padStart(2, '0');
  const mm = String(parsed.month).padStart(2, '0');
  const yy = String(parsed.year).slice(-2);
  return `${dd}-${mm}-${yy}`;
}

function isEffectiveDateOutdated(
  effectiveFrom: string | undefined,
  now: Date,
  timezone?: string,
): boolean {
  const parsed = parseEffectiveDate(effectiveFrom);
  if (!parsed) return false;
  let todayUtc: Date;
  try {
    todayUtc = localTime(now, timezone).date;
  } catch {
    todayUtc = localTime(now).date;
  }
  const diffDays = Math.floor(
    (todayUtc.getTime() - parsed.utcDate.getTime()) / MS_PER_DAY,
  );
  return diffDays >= OUTDATED_TIMINGS_DAYS;
}

type Props = NativeStackScreenProps<RootStackParamList, 'MosqueDetails'>;
export function MosqueDetailsScreen({ route, navigation }: Props) {
  const { colors, mode } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const compactEdit = width < 410 * fontScale;
  const s = React.useMemo(() => createStyles(colors), [colors]);

  const {
    mosques,
    favorites,
    toggleFavorite,
    settings,
    loading: appLoading,
    refresh,
    registration,
  } = useApp();
  const { isOffline, checkConnection } = useNetworkStatus();
  const reduceMotion = useReduceMotion();
  const params = route.params;
  const mosqueDetails =
    params && 'mosqueDetails' in params
      ? params.mosqueDetails
      : mosques.find(item => item.placeId === params?.placeId);
  const [mosque, setMosque] = useState<Mosque>();
  const [imageUri, setImageUri] = useState<string>();
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>();
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string>();
  const [noTimingsModalVisible, setNoTimingsModalVisible] = useState(false);
  const [extractedTimings, setExtractedTimings] = useState<
    ExtractedPrayerTiming[]
  >([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isEditingTimings, setIsEditingTimings] = useState(false);
  const [editedTimings, setEditedTimings] = useState<ExtractedPrayerTiming[]>(
    [],
  );
  const [pendingTimings, setPendingTimings] =
    useState<UpdateMosquePrayerTimingsPayload | null>(null);
  const [validationIssues, setValidationIssues] = useState<
    PrayerTimingValidationIssue[]
  >([]);
  const [validationModalVisible, setValidationModalVisible] = useState(false);
  const [validationMode, setValidationMode] = useState<'manual' | 'ocr'>('ocr');
  const [successModal, setSuccessModal] = useState<{
    visible: boolean;
    requiresReview: boolean;
  }>({ visible: false, requiresReview: false });
  const pendingMode = useRef<'manual' | 'ocr'>('ocr');
  const saveInProgress = useRef(false);
  const detailsScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const prayerCard = useRef<React.ComponentRef<typeof View>>(null);
  const shareInProgress = useRef(false);
  const operationInProgress = useRef(false);
  const latestRefresh = useRef(refresh);
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  const now = useJamaatClock();
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const fav = !!mosque && favorites.includes(mosque.placeId);
  const favoriteLabel = t(fav ? 'removeFavorite' : 'favorite');
  React.useLayoutEffect(() => {
    if (!mosque) return;
    const favoriteButton = (
      <Pressable
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={favoriteLabel}
        onPress={() => toggleFavorite(mosque.placeId)}
      >
        <Heart
          size={24}
          color={fav ? colors.primary : colors.text}
          fill={fav ? colors.primary : 'none'}
        />
      </Pressable>
    );
    navigation.setOptions?.({
      title: mosque.name,
      headerRight: () => favoriteButton,
    });
  }, [navigation, mosque, fav, colors, toggleFavorite, favoriteLabel]);
  useEffect(() => {
    latestRefresh.current = refresh;
  }, [refresh]);
  useEffect(() => {
    setMosque(mosqueDetails);
  }, [mosqueDetails]);

  useEffect(() => {
    return () => {
      if (imageUri) discardTimetablePreview(imageUri);
    };
  }, [imageUri]);

  const chooseImage = async (source: 'gallery' | 'camera') => {
    if (operationInProgress.current) return;

    operationInProgress.current = true;
    let isUploading = false;

    try {
      const response =
        source === 'gallery'
          ? await launchImageLibrary({
              mediaType: 'photo',
              selectionLimit: 1,
              quality: 0.8,
            })
          : await launchCamera({
              mediaType: 'photo',
              saveToPhotos: false,
              quality: 0.8,
            });

      if (response.didCancel) return;
      if (response.errorCode) {
        const permissionError = response.errorCode.includes('permission');
        Alert.alert(
          source === 'camera' && permissionError
            ? 'Camera permission needed'
            : source === 'gallery' && permissionError
            ? 'Photo access needed'
            : 'Could not select image',
          response.errorMessage ??
            (source === 'camera'
              ? 'Allow camera access in Settings and try again.'
              : 'Allow photo access in Settings and try again.'),
        );
        return;
      }

      const image = response.assets?.[0];
      const uri = image?.uri;

      if (!image || !uri) {
        Alert.alert(
          'Image unavailable',
          'No image URI was returned. Please try again.',
        );
        return;
      }
      setIsEditingTimings(false);
      setEditedTimings([]);
      setValidationIssues([]);
      setValidationModalVisible(false);
      setOcrError(undefined);
      setNoTimingsModalVisible(false);
      setExtractedTimings([]);
      setImageUri(uri);

      setUploadedImageUrl(undefined);
      if (!mosque?.placeId) {
        setOcrError('Cannot upload this photo without a mosque place ID.');
        return;
      }
      setIsOcrLoading(true);
      isUploading = true;
      const upload = await uploadMosqueImage(image, mosque.placeId);
      const url = upload.data?.imageUrl ?? upload.data?.url;
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        setUploadedImageUrl(url);
      }
      const ocr = upload.data?.ocr;
      if (__DEV__) {
        console.log('Timetable upload result', {
          status: upload.status,
          hasImageId: Boolean(upload.data?.imageId),
          hasImageUrl: Boolean(url),
          ocrStatus: ocr?.status,
        });
      }
      const detected = ocr?.detectedTimes ?? ocr?.draft?.prayerTimes;
      const rows = PRAYERS.map(({ name: prayer }) => {
        const entry =
          prayer === 'Jummah'
            ? detected?.jumma?.[0]
            : detected?.[prayer.toLowerCase()];
        return {
          prayer,
          azaan: typeof entry?.azaan === 'string' ? entry.azaan.trim() : '',
          jamaat: typeof entry?.jamaat === 'string' ? entry.jamaat.trim() : '',
        };
      });
      const formatExtractedRow = (
        row: ExtractedPrayerTiming,
      ): ExtractedPrayerTiming => ({
        ...row,
        azaan: row.azaan.trim() ? formatPrayerTime(row.azaan) : '',
        jamaat: row.jamaat.trim() ? formatPrayerTime(row.jamaat) : '',
      });
      if (rows.some(row => row.azaan || row.jamaat)) {
        // A labeled azaan must stay in its own field even if jamaat is missing.
        setExtractedTimings(
          rows
            .map(row => (row.azaan ? row : applyAzaanDefaults([row])[0]))
            .map(formatExtractedRow),
        );
        return;
      }
      const text = [ocr?.text, detected].find(
        value => typeof value === 'string' && value.trim(),
      );
      const timings = text ? parsePrayerTimings(getOcrLines({ text })) : [];
      if (!timings.length) {
        setNoTimingsModalVisible(true);
        return;
      }
      setExtractedTimings(applyAzaanDefaults(timings).map(formatExtractedRow));
    } catch (error) {
      if (isUploading) {
        setOcrError(
          'Image upload failed. Please select the photo again to retry.',
        );
        return;
      }
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const pickerNotLinked =
        errorMessage.includes('launchImageLibrary') &&
        errorMessage.includes('null');
      Alert.alert(
        pickerNotLinked
          ? 'Image picker needs a native rebuild'
          : source === 'camera'
          ? 'Could not open camera'
          : 'Could not open gallery',
        pickerNotLinked
          ? 'The installed app does not include the image picker yet. Rebuild and reinstall the app, then try again.'
          : 'Please try again.',
      );
    } finally {
      setIsOcrLoading(false);
      operationInProgress.current = false;
    }
  };

  const startEditingTimings = () => {
    if (!mosque || operationInProgress.current || saveInProgress.current)
      return;
    const rows: ExtractedPrayerTiming[] = PRAYERS.map(({ name }) => {
      const existing = mosque.prayerTimings.find(item => item.prayer === name);
      return {
        prayer: name,
        azaan: existing?.azaan?.trim() ? formatPrayerTime(existing.azaan) : '',
        jamaat: existing?.jamaat?.trim()
          ? formatPrayerTime(existing.jamaat)
          : '',
        isAzaanEstimated: false,
      };
    });
    setImageUri(undefined);
    setUploadedImageUrl(undefined);
    setOcrError(undefined);
    setNoTimingsModalVisible(false);
    setValidationIssues([]);
    setValidationModalVisible(false);
    setExtractedTimings([]);
    setEditedTimings(rows);
    setIsEditingTimings(true);
  };

  const cancelEditingTimings = () => {
    setIsEditingTimings(false);
    setEditedTimings([]);
    setValidationIssues([]);
    setValidationModalVisible(false);
  };

  const clearFieldError = (
    prayer: ExtractedPrayerTiming['prayer'],
    field: 'azaan' | 'jamaat',
  ) =>
    setValidationIssues(current => {
      if (current.length === 0) return current;
      return current.flatMap(issue => {
        if (issue.prayer !== prayer) return [issue];
        const remaining = issue.errors.filter(err => err.field !== field);
        return remaining.length > 0 ? [{ ...issue, errors: remaining }] : [];
      });
    });

  const hasFieldError = (
    prayer: ExtractedPrayerTiming['prayer'],
    field: 'azaan' | 'jamaat',
  ) =>
    validationIssues.some(
      issue =>
        issue.prayer === prayer &&
        issue.errors.some(err => err.field === field),
    );

  const hasPrayerError = (prayer: ExtractedPrayerTiming['prayer']) =>
    validationIssues.some(issue => issue.prayer === prayer);

  const updateEdited = (
    prayer: ExtractedPrayerTiming['prayer'],
    field: 'azaan' | 'jamaat',
    value: string | -1 | 1,
  ) => {
    clearFieldError(prayer, field);
    setEditedTimings(rows =>
      rows.map(row => {
        if (row.prayer !== prayer) return row;
        let next = value;
        if (typeof value === 'number') {
          const minutes = prayerMinutes(row[field]);
          if (minutes === null) return row;
          next = formatPrayerMinutes((minutes + value + 1440) % 1440);
        }
        return { ...row, [field]: next, isAzaanEstimated: false };
      }),
    );
  };

  const showImageOptions = () => {
    if (operationInProgress.current || isOcrLoading) return;
    const canEditExisting = Boolean(
      mosque?.timingAvailable && mosque.prayerTimings.length > 0,
    );
    const options = [
      { text: 'Choose from Gallery', onPress: () => chooseImage('gallery') },
      { text: 'Take Photo', onPress: () => chooseImage('camera') },
      ...(canEditExisting
        ? [{ text: t('editTimingsOption'), onPress: startEditingTimings }]
        : []),
      { text: t('cancel'), style: 'cancel' as const },
    ];
    Alert.alert(
      canEditExisting ? t('updatePrayerTimings') : 'Upload timetable image',
      canEditExisting
        ? 'Upload a timetable photo or edit the existing timings.'
        : 'Choose an image source',
      options,
    );
  };

  const removeImage = () => {
    if (operationInProgress.current || isOcrLoading) return;
    setImageUri(undefined);
    setUploadedImageUrl(undefined);
    setOcrError(undefined);
    setNoTimingsModalVisible(false);
    setValidationIssues([]);
    setValidationModalVisible(false);
    setExtractedTimings([]);
  };

  const updateExtracted = (
    prayer: ExtractedPrayerTiming['prayer'],
    field: 'azaan' | 'jamaat',
    value: string,
  ) => {
    clearFieldError(prayer, field);
    setExtractedTimings(rows =>
      rows.map(row =>
        row.prayer === prayer
          ? {
              ...row,
              [field]: value,
              isAzaanEstimated:
                field === 'azaan' ? false : row.isAzaanEstimated,
            }
          : row,
      ),
    );
  };
  const submitTimings = async (
    payload: UpdateMosquePrayerTimingsPayload,
    session: RegistrationSession,
    submitMode: 'manual' | 'ocr',
  ) => {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setIsSaving(true);
    try {
      const response = await updateMosquePrayerTimingsApi({
        ...payload,
        userId: session.user.id,
      });
      const requiresReview = Boolean(
        response?.data?.requiresReview ||
          response?.requiresReview ||
          response?.data?.status === 'pending' ||
          response?.status === 'pending',
      );
      const { fajr, dhuhr, asr, maghrib, isha } = payload.prayerTimes;
      const times = [fajr, dhuhr, asr, maghrib, isha, payload.jummaTimes[0]];
      const updatedTimings = PRAYERS.flatMap(({ name }, index) => {
        const entry = times[index];
        return entry
          ? [
              {
                prayer: name,
                azaan: entry.azaan,
                jamaat: entry.jamaat,
              },
            ]
          : [];
      });
      setMosque(current =>
        current?.placeId === payload.placeId
          ? {
              ...current,
              timingAvailable: true,
              effectiveFrom: payload.effectiveFrom,
              lastUpdated: payload.effectiveFrom,
              updatedBy: session.user.username,
              prayerTimings: updatedTimings,
            }
          : current,
      );
      if (submitMode === 'manual') {
        setIsEditingTimings(false);
        setEditedTimings([]);
      } else {
        removeImage();
      }
      queryClient.invalidateQueries({
        queryKey: contributionHistoryKey(session.user.id),
      });
      setSuccessModal({ visible: true, requiresReview });
    } catch {
      Alert.alert(t('timingsSaveError'), t('timingsSaveRetry'));
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };

  const saveTimings = (submitMode: 'manual' | 'ocr' = 'ocr') => {
    if (
      !mosque ||
      operationInProgress.current ||
      saveInProgress.current ||
      pendingTimings ||
      registration.status === 'checking'
    )
      return;
    const rows = submitMode === 'manual' ? editedTimings : extractedTimings;
    const source = submitMode === 'manual' ? 'USER' : 'OCR';
    const issues = getPrayerTimingValidationIssues(rows);
    const timings = buildPrayerTimingPayload(mosque, rows, new Date(), source);
    if (!timings || issues.length > 0) {
      setValidationMode(submitMode);
      setValidationIssues(issues);
      setValidationModalVisible(true);
      return;
    }
    setValidationIssues([]);
    setValidationModalVisible(false);
    if (registration.status === 'error') {
      registration.load();
      Alert.alert(t('timingsSaveError'), t('profileReadError'));
      return;
    }
    const payload = {
      ...timings,
      imageUrl: submitMode === 'manual' ? null : uploadedImageUrl ?? null,
    };
    const session = registration.getSession();
    if (session) {
      submitTimings(payload, session, submitMode);
    } else {
      pendingMode.current = submitMode;
      setPendingTimings(payload);
    }
  };

  const registerAndSave = async (input: RegistrationInput) => {
    if (!pendingTimings) return;
    const session = await registration.register(input);
    const submitMode = pendingMode.current;
    setPendingTimings(null);
    await submitTimings(pendingTimings, session, submitMode);
  };

  const sharePrayerTimings = async () => {
    const card = prayerCard.current;
    if (!card || shareInProgress.current) return;

    shareInProgress.current = true;
    setIsSharing(true);
    try {
      const url = await captureRef(card, {
        format: 'png',
        result: Platform.OS === 'android' ? 'data-uri' : 'tmpfile',
      });
      await Share.open({
        url,
        type: 'image/png',
        title: t('timingsShareWhatsApp'),
        useInternalStorage: true,
        failOnCancel: false,
      });
    } catch {
      Alert.alert(t('timingsShareError'), t('timingsShareRetry'));
    } finally {
      shareInProgress.current = false;
      setIsSharing(false);
    }
  };

  function showDirections(
    destination: RootStackParamList['MosqueNavigation']['destination'],
  ) {
    if (!validCoordinates(destination)) {
      Alert.alert(
        'Directions unavailable',
        'This masjid has no valid map location.',
      );
      return;
    }

    const { latitude, longitude } = destination;
    const end = encodeURIComponent(`${latitude},${longitude}`);

    const openMap = async (launch: () => Promise<unknown>) => {
      try {
        await launch();
      } catch {
        Alert.alert('Could not open maps', 'Please try again.');
      }
    };

    const openGoogle = () =>
      openMap(() => openGoogleMapsDirections(destination));
    if (Platform.OS !== 'ios') {
      void openGoogle();
      return;
    }

    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: 'Open directions in',
        userInterfaceStyle: mode,
        options: ['View in Google Maps', 'View in Apple Maps', 'Cancel'],
        cancelButtonIndex: 2,
      },
      index => {
        if (index === 0) void openGoogle();
        if (index === 1)
          void openMap(() =>
            Linking.openURL(`https://maps.apple.com/?daddr=${end}`),
          );
      },
    );
  }

  const handleRetryDetails = async () => {
    const online = await checkConnection();
    if (online) {
      await latestRefresh.current().catch(() => {});
    }
  };

  const handleSuccessDone = async () => {
    setSuccessModal(current => ({ ...current, visible: false }));
    await latestRefresh.current().catch(() => {});
  };

  if (!mosque)
    return (
      <Screen>
        {appLoading ? (
          <View style={s.centeredState}>
            <LoadingState />
          </View>
        ) : isOffline ? (
          <View style={s.centeredState}>
            <OfflineState onRetry={handleRetryDetails} />
          </View>
        ) : (
          <View style={s.centeredState}>
            <EmptyState
              title={t('stateEmptyDetailsTitle')}
              description={t('stateEmptyDetailsDesc')}
            />
          </View>
        )}
      </Screen>
    );
  const photo = mosque.photoUrl?.trim() || mosque.imageUrl?.trim();
  const hasTimes = mosque.timingAvailable && mosque.prayerTimings.length > 0;
  const updatedBy =
    typeof mosque.updatedBy === 'string'
      ? mosque.updatedBy
      : mosque.updatedBy?.username;
  const formattedLastUpdated = formatEffectiveDate(mosque.effectiveFrom);
  const isOutdatedTimings =
    hasTimes &&
    isEffectiveDateOutdated(mosque.effectiveFrom, now, mosque.timezone);
  const next = nextJamaat(mosque, now);
  const highlighted = mosque.prayerTimings.findIndex(
    row =>
      row.prayer === next?.prayer &&
      prayerMinutes(row.jamaat) === prayerMinutes(next.time),
  );
  const renderTable = (interactive: boolean) => (
    <View
      key={interactive && isEditingTimings ? 'editor' : 'table'}
      style={s.panel}
      onLayout={
        interactive && isEditingTimings
          ? event =>
              detailsScroll.current?.scrollTo({
                y: event.nativeEvent.layout.y,
                animated: true,
              })
          : undefined
      }
    >
      <View style={s.titleRow}>
        <View style={s.titleMain}>
          <CalendarDays size={23} color={colors.warning} />
          <View style={s.titleTextWrap}>
            <Text style={s.title}>{t('prayerTimings')}</Text>
            {formattedLastUpdated ? (
              <Text style={s.lastUpdated}>
                {t('lastUpdated')}: {formattedLastUpdated}
              </Text>
            ) : null}
            {interactive && hasTimes && (
              <Text style={s.lastUpdated}>
                {`${t('updatedBy')}: ${updatedBy?.trim() || '—'}`}
              </Text>
            )}
          </View>
        </View>
        {interactive &&
          hasTimes &&
          !isEditingTimings &&
          !imageUri &&
          !isOcrLoading && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('editTimings')}
              hitSlop={8}
              style={s.editChip}
              onPress={startEditingTimings}
            >
              <Pencil size={14} color={colors.primary} />
              <Text style={s.editChipText}>{t('editTimings')}</Text>
            </Pressable>
          )}
      </View>
      {interactive && isEditingTimings ? (
        <>
          <Text style={s.editHint}>{t('editTimingsHint')}</Text>
          <View style={[s.inlineEditRow, s.columns]}>
            {!compactEdit && (
              <Text style={s.editPrayer}>{t('prayerColumn')}</Text>
            )}
            <Text style={s.cell}>{t('azaan')}</Text>
            <Text style={s.cell}>{t('jamaat')}</Text>
          </View>
          {editedTimings.map(row => (
            <View key={row.prayer} style={s.inlineEditRow}>
              <Text
                style={[
                  s.editPrayer,
                  compactEdit && s.fullWidthPrayer,
                  hasPrayerError(row.prayer) && s.prayerErrorText,
                ]}
              >
                {row.prayer}
              </Text>
              {(['azaan', 'jamaat'] as const).map(field => {
                const label = `${row.prayer} ${t(field)}`;
                const disabled = prayerMinutes(row[field]) === null;
                const stepButton = (delta: -1 | 1) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${label} ${
                      delta > 0 ? '+' : '−'
                    } 1 min`}
                    disabled={disabled}
                    style={({ pressed }) => [
                      s.stepButton,
                      (disabled || pressed) && s.stepDim,
                    ]}
                    onPress={() => updateEdited(row.prayer, field, delta)}
                  >
                    <Text style={s.stepText}>{delta > 0 ? '+' : '−'}</Text>
                  </Pressable>
                );
                return (
                  <View
                    key={field}
                    style={[
                      s.stepper,
                      hasFieldError(row.prayer, field) && s.inputError,
                    ]}
                  >
                    {stepButton(-1)}
                    <TextInput
                      style={s.inlineTimeInput}
                      value={row[field]}
                      placeholder={field === 'azaan' ? '5:00 AM' : '5:15 AM'}
                      placeholderTextColor={colors.muted}
                      accessibilityLabel={label}
                      onChangeText={v => updateEdited(row.prayer, field, v)}
                    />
                    {stepButton(1)}
                  </View>
                );
              })}
            </View>
          ))}
          <View style={s.editActions}>
            <View style={s.editActionBtn}>
              <Button
                outline
                title={t('cancel')}
                disabled={isSaving}
                onPress={cancelEditingTimings}
              />
            </View>
            <View style={s.editActionBtn}>
              <Button
                title={t(
                  isSaving
                    ? 'timingsSaving'
                    : registration.status === 'checking'
                    ? 'profileChecking'
                    : 'timingsSave',
                )}
                disabled={
                  isSaving ||
                  registration.status === 'checking' ||
                  Boolean(pendingTimings)
                }
                onPress={() => saveTimings('manual')}
              />
            </View>
          </View>
        </>
      ) : hasTimes ? (
        <>
          <View style={[s.row, s.columns]}>
            <Text style={s.column}>{t('prayerColumn')}</Text>
            <Text style={s.cell}>{t('azaan')}</Text>
            <Text style={s.cell}>{t('jamaat')}</Text>
          </View>
          {mosque.prayerTimings.map((row, index) => {
            const active = highlighted === index;
            return (
              <View key={index} style={[s.row, active && s.active]}>
                <Text style={[s.column, active && s.bold]}>{row.prayer}</Text>
                <Text style={[s.cell, active && s.bold]}>
                  {formatPrayerTime(row.azaan)}
                </Text>
                <Text style={[s.cell, active && s.bold]}>
                  {formatPrayerTime(row.jamaat)}
                </Text>
              </View>
            );
          })}
        </>
      ) : (
        <Text style={s.empty}>{t('unavailable')}</Text>
      )}
    </View>
  );
  return (
    <View style={s.root}>
      <Screen>
        <ScrollView
          ref={detailsScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.content}
        >
          {isOffline && (
            <OfflineState variant="banner" onRetry={handleRetryDetails} />
          )}
          <View style={s.photo}>
            <Image
              accessibilityLabel={mosque.name}
              resizeMode="cover"
              style={s.photoImage}
              source={
                photo && photo !== failedPhoto
                  ? { uri: photo }
                  : require('../assets/mosque-default.png')
              }
              onError={() => setFailedPhoto(photo)}
            />
          </View>
          <View style={s.identity}>
            <View style={s.info}>
              <Text accessibilityRole="header" style={s.name}>
                {mosque.name}
              </Text>
              <View style={s.location}>
                <MapPin size={16} color={colors.primary} />
                <Text style={s.address}>{mosque.address}</Text>
              </View>
            </View>
            <Text style={s.distance}>{mosque.distanceKm.toFixed(1)} km</Text>
          </View>
          <View style={s.actions}>
            <Pressable
              accessibilityRole="button"
              style={[s.action, s.green, s.directions]}
              onPress={() => showDirections(mosque)}
            >
              <Navigation size={18} color="white" />
              <Text style={s.white}>{t('directions')}</Text>
            </Pressable>
            {hasTimes && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('timingsShareWhatsApp')}
                style={[s.action, s.share]}
                disabled={isSharing}
                onPress={sharePrayerTimings}
              >
                {isSharing ? (
                  <ActivityIndicator color={colors.text} />
                ) : (
                  <Share2 size={18} color={colors.text} />
                )}
                <Text style={s.actionText}>{t('share')}</Text>
              </Pressable>
            )}
          </View>
          {isOutdatedTimings && (
            <View testID="outdated-timings-card" style={s.outdatedCard}>
              <View style={s.outdatedIconWrap}>
                <AlertTriangle size={18} color={colors.warning} />
              </View>
              <View style={s.outdatedBody}>
                <Text style={s.outdatedTitle}>{t('outdatedTimingsTitle')}</Text>
                <Text style={s.outdatedText}>
                  {t('outdatedTimingsMessage')}
                </Text>
              </View>
            </View>
          )}
          {(hasTimes || isEditingTimings) && renderTable(true)}
          {isEditingTimings ? null : !imageUri ? (
            <>
              {hasTimes ? (
                <View style={s.sawaabCard}>
                  <View style={s.sawaabHeader}>
                    <Heart
                      size={15}
                      color={colors.primary}
                      fill={colors.softGreen}
                    />
                    <Text style={s.sawaabTitle}>
                      {t('beHisaabSawaabTitle')}
                    </Text>
                  </View>
                  <Text style={s.sawaabText}>{t('beHisaabSawaabMessage')}</Text>
                </View>
              ) : (
                <View style={s.sawaabHeroCard}>
                  <View style={s.sawaabHeroHalo}>
                    <View style={s.sawaabHeroIcon}>
                      <Heart
                        size={26}
                        color={colors.primary}
                        fill={
                          colors.background === '#09090B'
                            ? '#17664D'
                            : '#D5EAD9'
                        }
                      />
                    </View>
                  </View>
                  <View style={s.sawaabStatusPill}>
                    <CalendarDays size={13} color={colors.warning} />
                    <Text style={s.sawaabStatusText}>{t('unavailable')}</Text>
                  </View>
                  <Text style={s.sawaabHeroTitle}>
                    {t('beHisaabSawaabTitle')}
                  </Text>
                  <View style={s.sawaabHeroRule} />
                  <Text style={s.sawaabHeroText}>
                    {t('beHisaabSawaabMessage')}
                  </Text>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: isOcrLoading }}
                disabled={isOcrLoading}
                onPress={showImageOptions}
                style={[s.action, s.green, s.update]}
              >
                <Camera size={22} color="white" />
                <Text style={s.updateText}>{t('updatePrayerTimings')}</Text>
              </Pressable>
            </>
          ) : (
            <View style={s.imagePreview}>
              <Image
                source={{ uri: imageUri }}
                style={s.previewImage}
                resizeMode="contain"
              />
              <Pressable
                disabled={isOcrLoading}
                accessibilityState={{ disabled: isOcrLoading }}
                style={s.removeBtn}
                onPress={removeImage}
              >
                <X size={16} color={colors.warning} />
                <Text style={s.removeBtnText}>Remove image</Text>
              </Pressable>
              <Pressable
                disabled={isOcrLoading}
                accessibilityState={{ disabled: isOcrLoading }}
                style={s.changeBtn}
                onPress={showImageOptions}
              >
                <Upload size={14} color={colors.primary} />
                <Text style={s.changeBtnText}>Change image</Text>
              </Pressable>
            </View>
          )}
          {ocrError ? <Text style={s.ocrError}>{ocrError}</Text> : null}
          {!isEditingTimings && !isOcrLoading && !extractedTimings.length && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('manualPrayerTimings')}
              onPress={startEditingTimings}
              style={s.manualAction}
            >
              <Text style={s.manualText}>{t('manualPrayerTimings')}</Text>
            </Pressable>
          )}
          {extractedTimings.length > 0 && !isOcrLoading ? (
            <>
              <Text style={s.heading}>Review extracted timings</Text>
              <Text style={s.ocrDescription}>
                Check and correct the detected values before saving.
              </Text>
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                <View style={s.tableHead}>
                  <Text style={s.head}>Prayer</Text>
                  <Text style={s.head}>{t('azaan')}</Text>
                  <Text style={s.head}>{t('jamaat')}</Text>
                </View>
                {extractedTimings.map(row => {
                  const label =
                    PRAYERS.find(p => p.name === row.prayer)?.label ??
                    row.prayer;
                  return (
                    <View key={row.prayer} style={s.editRow}>
                      <Text
                        style={[
                          s.prayer,
                          hasPrayerError(row.prayer) && s.prayerErrorText,
                        ]}
                      >
                        {label}
                      </Text>
                      <TextInput
                        style={[
                          s.timeInput,
                          hasFieldError(row.prayer, 'azaan') && s.inputError,
                        ]}
                        value={row.azaan}
                        placeholder="Azaan"
                        placeholderTextColor={colors.muted}
                        accessibilityLabel={`${label} ${t('azaan')}`}
                        onChangeText={v =>
                          updateExtracted(row.prayer, 'azaan', v)
                        }
                      />
                      <TextInput
                        style={[
                          s.timeInput,
                          hasFieldError(row.prayer, 'jamaat') && s.inputError,
                        ]}
                        value={row.jamaat}
                        placeholder="Jamaat"
                        placeholderTextColor={colors.muted}
                        accessibilityLabel={`${label} ${t('jamaat')}`}
                        onChangeText={v =>
                          updateExtracted(row.prayer, 'jamaat', v)
                        }
                      />
                    </View>
                  );
                })}
              </Card>
              <Button
                title={t(
                  isSaving
                    ? 'timingsSaving'
                    : registration.status === 'checking'
                    ? 'profileChecking'
                    : 'timingsSave',
                )}
                disabled={
                  isSaving ||
                  registration.status === 'checking' ||
                  Boolean(pendingTimings)
                }
                onPress={() => saveTimings('ocr')}
              />
            </>
          ) : null}
        </ScrollView>
        {hasTimes && (
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={s.offscreen}
          >
            <View
              testID="prayer-timings-image"
              ref={prayerCard}
              collapsable={false}
              style={s.capture}
            >
              <Text style={s.captureTitle}>{mosque.name}</Text>
              {renderTable(false)}
            </View>
          </View>
        )}
        {pendingTimings && (
          <UserRegistrationModal
            language={settings.language}
            onCancel={() => setPendingTimings(null)}
            onSubmit={registerAndSave}
          />
        )}
        <SuccessModal
          visible={successModal.visible}
          requiresReview={successModal.requiresReview}
          onDone={handleSuccessDone}
        />
        <Modal
          visible={validationModalVisible}
          transparent
          animationType={reduceMotion ? 'none' : 'fade'}
          statusBarTranslucent
          onRequestClose={() => setValidationModalVisible(false)}
        >
          <SafeAreaView style={s.modalBackdrop}>
            <View
              testID="timings-incomplete-modal"
              accessibilityViewIsModal
              accessibilityRole="alert"
              accessibilityLabel={`${t('timingsIncompleteTitle')}. ${t(
                'timingsIncompleteBody',
              )}`}
              style={s.modalCard}
            >
              <View style={s.validationIconHalo}>
                <View style={s.validationIconBadge}>
                  <AlertTriangle size={28} color={colors.warning} />
                </View>
              </View>
              <View style={s.modalAccentRule} />
              <Text style={s.modalTitle}>{t('timingsIncompleteTitle')}</Text>
              <Text style={s.modalDescription}>
                {t('timingsIncompleteBody')}
              </Text>
              {validationIssues.length > 0 && (
                <ScrollView
                  style={s.validationListScroll}
                  contentContainerStyle={s.validationList}
                  showsVerticalScrollIndicator={false}
                >
                  {validationIssues.map(issue => {
                    const prayerLabel =
                      validationMode === 'ocr'
                        ? PRAYERS.find(p => p.name === issue.prayer)?.label ??
                          issue.prayer
                        : issue.prayer;
                    return (
                      <View key={issue.prayer} style={s.validationRow}>
                        <Text style={s.validationPrayer}>{prayerLabel}</Text>
                        <View style={s.validationChips}>
                          {issue.errors.map(err => (
                            <View key={err.field} style={s.validationChip}>
                              <Text style={s.validationChipText}>
                                {t(err.field)}{' '}
                                {t(
                                  err.reason === 'missing'
                                    ? 'timingFieldMissing'
                                    : 'timingFieldInvalid',
                                )}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('timingsFixAction')}
                onPress={() => setValidationModalVisible(false)}
                style={({ pressed }) => [
                  s.modalButton,
                  pressed && s.modalButtonPressed,
                ]}
              >
                <Text style={s.modalButtonText}>{t('timingsFixAction')}</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </Modal>
        <Modal
          visible={noTimingsModalVisible && !isOcrLoading}
          transparent
          animationType={reduceMotion ? 'none' : 'fade'}
          statusBarTranslucent
          onRequestClose={() => setNoTimingsModalVisible(false)}
        >
          <SafeAreaView style={s.modalBackdrop}>
            <View
              testID="ocr-no-timings-modal"
              accessibilityViewIsModal
              accessibilityRole="alert"
              accessibilityLabel={`${t('ocrNoTimingsTitle')}. ${t(
                'ocrNoTimingsDesc',
              )}`}
              style={s.modalCard}
            >
              <View style={s.modalIllustrationHalo}>
                <View style={s.modalIllustrationFrame}>
                  <Image
                    source={ERROR_ILLUSTRATION}
                    style={s.modalIllustrationImage}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                  />
                </View>
              </View>
              <View style={s.modalAccentRule} />
              <Text style={s.modalTitle}>{t('ocrNoTimingsTitle')}</Text>
              <Text style={s.modalDescription}>{t('ocrNoTimingsDesc')}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('ocrNoTimingsAction')}
                onPress={() => setNoTimingsModalVisible(false)}
                style={({ pressed }) => [
                  s.modalButton,
                  pressed && s.modalButtonPressed,
                ]}
              >
                <Text style={s.modalButtonText}>{t('ocrNoTimingsAction')}</Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </Modal>
      </Screen>
      {isOcrLoading ? (
        <LoadingState
          variant="overlay"
          title={t('ocrAnalyzingTitle')}
          description={t('ocrAnalyzingDesc')}
          testID="ocr-loading-overlay"
        />
      ) : null}
    </View>
  );
}
const createStyles = (colors: Palette) =>
  StyleSheet.create({
    root: { flex: 1 },
    content: { paddingTop: 8, paddingBottom: 34 },
    centeredState: { flex: 1, justifyContent: 'center' },
    photo: {
      width: '100%',
      height: 182,
      overflow: 'hidden',
      borderRadius: 22,
      backgroundColor: colors.subtle,
    },
    photoImage: { width: '100%', height: '100%' },
    identity: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginVertical: 14,
    },
    info: { flex: 1, gap: 6 },
    name: { fontSize: 22, fontWeight: '700', color: colors.text },
    location: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
    address: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 },
    distance: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 18,
      overflow: 'hidden',
      color: colors.primary,
      backgroundColor: colors.softGreen,
      fontWeight: '600',
    },
    actions: { flexDirection: 'row', gap: 10, marginBottom: 18 },
    action: {
      flexDirection: 'row',
      gap: 9,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 43,
      borderRadius: 28,
      backgroundColor: colors.subtle,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 6,
    },
    green: {
      backgroundColor: '#00683e',
      borderColor: colors.background === '#09090B' ? '#009c63' : '#C8AE63',
      experimental_backgroundImage:
        'linear-gradient(165deg, #0aaa6e 0%, #00683e 50%, #004327 100%)',
    },
    directions: { flex: 1.3 },
    share: { flex: 1 },
    white: { color: 'white', fontWeight: '600', flexShrink: 1 },
    actionText: { color: colors.text, fontWeight: '500', flexShrink: 1 },
    update: { marginTop: 0, minHeight: 48 },
    manualAction: {
      alignSelf: 'center',
      justifyContent: 'center',
      minHeight: 48,
      paddingVertical: 12,
    },
    manualText: {
      color: colors.primary,
      fontWeight: '600',
      textAlign: 'center',
      textDecorationLine: 'underline',
    },
    updateText: {
      color: 'white',
      fontWeight: '600',
      fontSize: 16,
      flexShrink: 1,
    },
    sawaabCard: {
      marginTop: 22,
      marginBottom: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 16,
      backgroundColor:
        colors.background === '#09090B' ? colors.softGreen : '#FCF8EE',
      borderWidth: 1,
      borderColor: colors.background === '#09090B' ? colors.border : '#DEC687',
      alignItems: 'center',
      gap: 4,
    },
    sawaabHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      maxWidth: '100%',
    },
    sawaabTitle: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: '700',
      flexShrink: 1,
      textAlign: 'center',
    },
    sawaabText: {
      color: colors.muted,
      fontSize: 12.5,
      lineHeight: 18,
      textAlign: 'center',
    },
    sawaabHeroCard: {
      marginTop: 2,
      marginBottom: 16,
      paddingHorizontal: 22,
      paddingTop: 26,
      paddingBottom: 24,
      borderRadius: 22,
      backgroundColor:
        colors.background === '#09090B' ? colors.softGreen : '#FCF8EE',
      borderWidth: 1,
      borderColor:
        colors.background === '#09090B' ? colors.greenBorder : '#DEC687',
      experimental_backgroundImage:
        colors.background === '#09090B'
          ? 'linear-gradient(160deg, #10372A 0%, #0b241b 55%, #0d1613 100%)'
          : 'linear-gradient(160deg, #F2F8F3 0%, #FCF8EE 65%, #F8F0DC 100%)',
      alignItems: 'center',
    },
    sawaabHeroHalo: {
      padding: 6,
      borderRadius: RADIUS.pill,
      backgroundColor:
        colors.background === '#09090B'
          ? 'rgba(53, 246, 189, 0.08)'
          : 'rgba(11, 99, 64, 0.06)',
      borderWidth: 1,
      borderColor:
        colors.background === '#09090B'
          ? 'rgba(53, 246, 189, 0.22)'
          : 'rgba(11, 99, 64, 0.16)',
      marginBottom: 14,
    },
    sawaabHeroIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.background === '#09090B' ? '#0d2b21' : '#E7F3EB',
      alignItems: 'center',
      justifyContent: 'center',
    },
    sawaabStatusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.softWarning,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 14,
    },
    sawaabStatusText: {
      color: colors.warning,
      fontSize: 11.5,
      fontWeight: '700',
    },
    sawaabHeroTitle: {
      color: colors.primary,
      fontSize: 18,
      lineHeight: 25,
      fontWeight: '700',
      textAlign: 'center',
    },
    sawaabHeroRule: {
      width: 38,
      height: 2,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.warning,
      opacity: colors.background === '#09090B' ? 0.8 : 0.65,
      marginVertical: 12,
    },
    sawaabHeroText: {
      color: colors.muted,
      fontSize: 14,
      lineHeight: 21,
      textAlign: 'center',
    },
    panel: {
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor:
        colors.background === '#09090B' ? '#0d1112' : colors.surface,
      paddingHorizontal: 5,
      paddingBottom: 7,
    },
    titleRow: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 16,
    },
    titleMain: {
      flexDirection: 'row',
      gap: 13,
      alignItems: 'center',
      flex: 1,
    },
    titleTextWrap: {
      flex: 1,
      gap: 2,
    },
    title: { fontSize: 18, fontWeight: '600', color: colors.text },
    lastUpdated: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.muted,
    },
    outdatedCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      marginBottom: 14,
      paddingHorizontal: 14,
      paddingVertical: 13,
      borderRadius: 16,
      backgroundColor: colors.softWarning,
      borderWidth: 1,
      borderColor: colors.warningBorder,
    },
    outdatedIconWrap: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor:
        colors.background === '#09090B'
          ? 'rgba(255, 211, 78, 0.14)'
          : 'rgba(154, 104, 13, 0.12)',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 1,
    },
    outdatedBody: {
      flex: 1,
      gap: 3,
    },
    outdatedTitle: {
      color: colors.warning,
      fontSize: 13.5,
      fontWeight: '700',
    },
    outdatedText: {
      color: colors.warningText,
      fontSize: 12.5,
      lineHeight: 18,
    },
    editChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: 99,
      backgroundColor: colors.softGreen,
      borderWidth: 1,
      borderColor: colors.border,
    },
    editChipText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '700',
    },
    editHint: {
      color: colors.muted,
      fontSize: 12,
      paddingHorizontal: 12,
      paddingBottom: 10,
    },
    inlineEditRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 6,
      flexWrap: 'wrap',
      paddingHorizontal: 4,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      gap: 6,
    },
    editPrayer: {
      width: 68,
      fontSize: 14,
      fontWeight: '500',
      color: colors.text,
    },
    fullWidthPrayer: { width: '100%' },
    stepper: {
      flex: 1,
      flexDirection: 'row',
      direction: 'ltr',
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 9,
      overflow: 'hidden',
      backgroundColor: colors.background,
    },
    stepButton: {
      width: 32,
      minHeight: 40,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.softGreen,
    },
    stepText: { fontSize: 20, fontWeight: '600', color: colors.primary },
    stepDim: { opacity: 0.45 },
    inlineTimeInput: {
      flex: 1,
      minWidth: 0,
      padding: 0,
      fontSize: 12,
      color: colors.text,
      textAlign: 'center',
    },
    editActions: {
      flexDirection: 'row',
      gap: 10,
      paddingHorizontal: 12,
      paddingTop: 12,
      paddingBottom: 6,
    },
    editActionBtn: {
      flex: 1,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 37,
      paddingVertical: 7,
      paddingHorizontal: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
    },
    columns: {
      backgroundColor: colors.subtle,
      borderRadius: 12,
      borderBottomWidth: 0,
    },
    column: { flex: 1.15, color: colors.text, fontWeight: '500' },
    cell: { flex: 1, color: colors.text, textAlign: 'center' },
    active: {
      backgroundColor: '#004329',
      borderWidth: 1,
      borderBottomWidth: 1,
      borderColor: colors.background === '#09090B' ? '#008958' : '#C8AE63',
      borderRadius: 12,
      experimental_backgroundImage: 'linear-gradient(145deg, #00331f, #006438)',
    },
    bold: { color: 'white', fontWeight: '700' },
    empty: { color: colors.muted, padding: 15 },
    offscreen: { position: 'absolute', left: -10000, top: 0, width: 380 },
    capture: { padding: 16, backgroundColor: colors.background },
    captureTitle: {
      fontSize: 22,
      fontWeight: '700',
      textAlign: 'center',
      color: colors.text,
      marginBottom: 15,
    },
    heading: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
      marginTop: 25,
    },
    ocrDescription: { fontSize: 12, color: colors.muted, marginVertical: 8 },
    imagePreview: { marginTop: 14, gap: 10 },
    previewImage: {
      width: '100%',
      height: 220,
      borderRadius: 14,
      backgroundColor: colors.subtle,
    },
    removeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: colors.softWarning,
    },
    removeBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.warning,
    },
    changeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 10,
      borderRadius: 10,
      backgroundColor: colors.softGreen,
      borderWidth: 1,
      borderColor: colors.border,
    },
    changeBtnText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
    ocrStatus: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginTop: 12,
    },
    ocrError: { fontSize: 12, color: colors.warning, marginTop: 8 },
    tableHead: {
      flexDirection: 'row',
      padding: 14,
      backgroundColor: colors.subtle,
    },
    head: {
      flex: 1,
      fontSize: 11,
      fontWeight: '800',
      color: colors.muted,
      textAlign: 'center',
    },
    editRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 6,
    },
    timeInput: {
      flex: 1,
      minWidth: 0,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 6,
      paddingVertical: 8,
      fontSize: 12,
      color: colors.text,
      textAlign: 'center',
    },
    prayer: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.text },
    modalBackdrop: {
      flex: 1,
      backgroundColor:
        colors.background === '#09090B'
          ? 'rgba(0,0,0,0.72)'
          : 'rgba(15,28,23,0.48)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 22,
    },
    modalCard: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: colors.surface,
      borderColor:
        colors.background === '#09090B' ? colors.warningBorder : colors.border,
      borderWidth: 1,
      borderRadius: 26,
      paddingHorizontal: 24,
      paddingTop: 26,
      paddingBottom: 24,
      alignItems: 'center',
      elevation: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: colors.background === '#09090B' ? 0.55 : 0.22,
      shadowRadius: 24,
    },
    modalIllustrationHalo: {
      padding: 8,
      borderRadius: 36,
      backgroundColor:
        colors.background === '#09090B' ? colors.softWarning : colors.subtle,
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 16,
    },
    modalIllustrationFrame: {
      width: 140,
      height: 140,
      borderRadius: 26,
      overflow: 'hidden',
      backgroundColor: colors.background,
    },
    modalIllustrationImage: {
      width: '100%',
      height: '100%',
    },
    modalAccentRule: {
      width: 36,
      height: 2,
      borderRadius: RADIUS.pill,
      backgroundColor: colors.warning,
      opacity: colors.background === '#09090B' ? 0.85 : 0.65,
      marginBottom: 14,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
      letterSpacing: 0.1,
    },
    modalDescription: {
      fontSize: 13.5,
      lineHeight: 20,
      color: colors.muted,
      textAlign: 'center',
      marginTop: 8,
    },
    modalButton: {
      marginTop: 22,
      width: '100%',
      minHeight: 50,
      borderRadius: RADIUS.md,
      backgroundColor: colors.filled,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    modalButtonPressed: {
      opacity: 0.85,
    },
    modalButtonText: {
      color: colors.onFilled,
      fontSize: 15,
      fontWeight: '800',
      textAlign: 'center',
    },
    inputError: {
      borderColor: colors.danger,
      borderWidth: 1.5,
      backgroundColor:
        colors.background === '#09090B'
          ? 'rgba(255, 164, 156, 0.12)'
          : 'rgba(163, 58, 50, 0.08)',
    },
    prayerErrorText: {
      color: colors.danger,
      fontWeight: '700',
    },
    validationIconHalo: {
      padding: 8,
      borderRadius: RADIUS.pill,
      backgroundColor:
        colors.background === '#09090B'
          ? 'rgba(255, 211, 78, 0.09)'
          : 'rgba(154, 104, 13, 0.08)',
      borderWidth: 1,
      borderColor: colors.warningBorder,
      marginBottom: 16,
    },
    validationIconBadge: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.softWarning,
      alignItems: 'center',
      justifyContent: 'center',
    },
    validationListScroll: {
      width: '100%',
      maxHeight: 220,
      marginTop: 16,
    },
    validationList: {
      gap: 8,
    },
    validationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: colors.subtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    validationPrayer: {
      color: colors.text,
      fontSize: 13.5,
      fontWeight: '700',
      flexShrink: 0,
    },
    validationChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: 6,
      flex: 1,
    },
    validationChip: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADIUS.pill,
      backgroundColor:
        colors.background === '#09090B'
          ? 'rgba(255, 164, 156, 0.14)'
          : 'rgba(163, 58, 50, 0.1)',
      borderWidth: 1,
      borderColor:
        colors.background === '#09090B'
          ? 'rgba(255, 164, 156, 0.35)'
          : 'rgba(163, 58, 50, 0.28)',
    },
    validationChipText: {
      color: colors.danger,
      fontSize: 11,
      fontWeight: '700',
    },
  });
