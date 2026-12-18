import React, { useEffect, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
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
  Ellipsis,
  X,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Card, Button, Empty } from '../components/ui';
import { useApp } from '../store/AppContext';
import { UserRegistrationModal } from '../components/UserRegistrationModal';
import type {
  RegistrationInput,
  RegistrationSession,
} from '../api/userApis/registration';
import { queryClient } from '../config/queryClient';
import { contributionHistoryKey } from '../services/contributionHistory';
import { buildPrayerTimingPayload } from '../utils/prayerTimingSubmission';
import { Mosque, UpdateMosquePrayerTimingsPayload } from '../types';
import { useAppTheme, type Palette } from '../theme';
import { RootStackParamList } from '../navigation/types';
import { STRINGS } from '../i18n/translations';
import { useJamaatClock } from '../hooks/useJamaatClock';
import {
  formatPrayerTime,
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

type Props = NativeStackScreenProps<RootStackParamList, 'MosqueDetails'>;
export function MosqueDetailsScreen({ route, navigation }: Props) {
  const { colors, mode } = useAppTheme();
  const s = React.useMemo(() => createStyles(colors), [colors]);

  const {
    mosques,
    favorites,
    toggleFavorite,
    settings,
    refresh,
    registration,
  } = useApp();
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
  const [extractedTimings, setExtractedTimings] = useState<
    ExtractedPrayerTiming[]
  >([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [pendingTimings, setPendingTimings] =
    useState<UpdateMosquePrayerTimingsPayload | null>(null);
  const saveInProgress = useRef(false);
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
      setOcrError(undefined);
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
      if (rows.some(row => row.azaan || row.jamaat)) {
        // A labeled azaan must stay in its own field even if jamaat is missing.
        setExtractedTimings(
          rows.map(row => (row.azaan ? row : applyAzaanDefaults([row])[0])),
        );
        return;
      }
      const text = [ocr?.text, detected].find(
        value => typeof value === 'string' && value.trim(),
      );
      const timings = text ? parsePrayerTimings(getOcrLines({ text })) : [];
      if (!timings.length) {
        setOcrError(
          'Photo uploaded, but no prayer times were detected. Try a clearer photo.',
        );
        return;
      }
      setExtractedTimings(applyAzaanDefaults(timings));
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

  const showImageOptions = () =>
    Alert.alert('Upload timetable image', 'Choose an image source', [
      { text: 'Choose from Gallery', onPress: () => chooseImage('gallery') },
      { text: 'Take Photo', onPress: () => chooseImage('camera') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const removeImage = () => {
    setImageUri(undefined);
    setUploadedImageUrl(undefined);
    setOcrError(undefined);
    setExtractedTimings([]);
  };

  const updateExtracted = (
    prayer: ExtractedPrayerTiming['prayer'],
    field: 'azaan' | 'jamaat',
    value: string,
  ) =>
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
  const submitTimings = async (
    payload: UpdateMosquePrayerTimingsPayload,
    session: RegistrationSession,
  ) => {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setIsSaving(true);
    try {
      await updateMosquePrayerTimingsApi(payload);
      const { fajr, dhuhr, asr, maghrib, isha } = payload.prayerTimes;
      const times = [fajr, dhuhr, asr, maghrib, isha, payload.jummaTimes[0]];
      setMosque(current =>
        current?.placeId === payload.placeId
          ? {
              ...current,
              timingAvailable: true,
              lastUpdated: payload.effectiveFrom,
              prayerTimings: PRAYERS.map(({ name }, index) => ({
                prayer: name,
                azaan: times[index].azaan,
                jamaat: times[index].jamaat,
              })),
            }
          : current,
      );
      queryClient.invalidateQueries({
        queryKey: contributionHistoryKey(session.user.id),
      });
      Alert.alert(t('timingsSavedTitle'), t('timingsSavedBody'));
      await latestRefresh.current().catch(() => {});
    } catch {
      Alert.alert(t('timingsSaveError'), t('timingsSaveRetry'));
    } finally {
      saveInProgress.current = false;
      setIsSaving(false);
    }
  };

  const saveTimings = () => {
    if (
      !mosque ||
      operationInProgress.current ||
      saveInProgress.current ||
      pendingTimings ||
      registration.status === 'checking'
    )
      return;
    const timings = buildPrayerTimingPayload(mosque, extractedTimings);
    if (!timings) {
      Alert.alert(t('timingsIncompleteTitle'), t('timingsIncompleteBody'));
      return;
    }
    if (registration.status === 'error') {
      registration.load();
      Alert.alert(t('timingsSaveError'), t('profileReadError'));
      return;
    }
    const payload = { ...timings, imageUrl: uploadedImageUrl ?? null };
    const session = registration.getSession();
    if (session) {
      submitTimings(payload, session);
    } else {
      setPendingTimings(payload);
    }
  };

  const registerAndSave = async (input: RegistrationInput) => {
    if (!pendingTimings) return;
    const session = await registration.register(input);
    setPendingTimings(null);
    await submitTimings(pendingTimings, session);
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

  if (!mosque)
    return (
      <Screen>
        <Empty
          title="Mosque not found"
          description="Demo record unavailable."
        />
      </Screen>
    );
  const photo = mosque.photoUrl?.trim() || mosque.imageUrl?.trim();
  const hasTimes = mosque.timingAvailable && mosque.prayerTimings.length > 0;
  const next = nextJamaat(mosque, now);
  const highlighted = mosque.prayerTimings.findIndex(
    row =>
      row.prayer === next?.prayer &&
      prayerMinutes(row.jamaat) === prayerMinutes(next.time),
  );
  const table = (
    <View style={s.panel}>
      <View style={s.titleRow}>
        <CalendarDays size={23} color={colors.warning} />
        <Text style={s.title}>{t('prayerTimings')}</Text>
      </View>
      {hasTimes ? (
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
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('details')}
            style={[s.action, s.more]}
            onPress={() =>
              Alert.alert(
                mosque.name,
                [
                  t(mosque.isVerified ? 'verified' : 'unverified'),
                  t('updated') + ': ' + (mosque.effectiveFrom ?? '—'),
                  mosque.address,
                ].join('\n'),
              )
            }
          >
            <Ellipsis size={22} color={colors.text} />
          </Pressable>
        </View>
        {table}
        {!imageUri ? (
          <Pressable
            accessibilityRole="button"
            onPress={showImageOptions}
            style={[s.action, s.green, s.update]}
          >
            <Camera size={22} color="white" />
            <Text style={s.updateText}>{t('updatePrayerTimings')}</Text>
          </Pressable>
        ) : (
          <View style={s.imagePreview}>
            <Image
              source={{ uri: imageUri }}
              style={s.previewImage}
              resizeMode="contain"
            />
            <Pressable
              disabled={isOcrLoading}
              style={s.removeBtn}
              onPress={removeImage}
            >
              <X size={16} color={colors.warning} />
              <Text style={s.removeBtnText}>Remove image</Text>
            </Pressable>
            <Pressable
              disabled={isOcrLoading}
              style={s.changeBtn}
              onPress={showImageOptions}
            >
              <Upload size={14} color={colors.primary} />
              <Text style={s.changeBtnText}>Change image</Text>
            </Pressable>
          </View>
        )}
        {isOcrLoading ? (
          <View style={s.ocrStatus}>
            <ActivityIndicator color={colors.primary} />
            <Text style={s.ocrDescription}>Uploading timetable…</Text>
          </View>
        ) : null}
        {ocrError ? <Text style={s.ocrError}>{ocrError}</Text> : null}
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
              {extractedTimings.map(row => (
                <View key={row.prayer} style={s.editRow}>
                  <Text style={s.prayer}>
                    {PRAYERS.find(p => p.name === row.prayer)?.label}
                  </Text>
                  <TextInput
                    style={s.timeInput}
                    value={row.azaan}
                    placeholder="Azaan"
                    placeholderTextColor={colors.muted}
                    onChangeText={v => updateExtracted(row.prayer, 'azaan', v)}
                  />
                  <TextInput
                    style={s.timeInput}
                    value={row.jamaat}
                    placeholder="Jamaat"
                    placeholderTextColor={colors.muted}
                    onChangeText={v => updateExtracted(row.prayer, 'jamaat', v)}
                  />
                </View>
              ))}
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
              onPress={saveTimings}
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
            {table}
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
    </Screen>
  );
}
const createStyles = (colors: Palette) =>
  StyleSheet.create({
    content: { paddingTop: 8, paddingBottom: 34 },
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
      borderColor: '#009c63',
      experimental_backgroundImage:
        'linear-gradient(165deg, #0aaa6e 0%, #00683e 50%, #004327 100%)',
    },
    directions: { flex: 1.3 },
    share: { flex: 1 },
    more: { width: 49 },
    white: { color: 'white', fontWeight: '600', flexShrink: 1 },
    actionText: { color: colors.text, fontWeight: '500', flexShrink: 1 },
    update: { marginTop: 26, minHeight: 48 },
    updateText: {
      color: 'white',
      fontWeight: '600',
      fontSize: 16,
      flexShrink: 1,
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
      gap: 13,
      alignItems: 'center',
      padding: 16,
    },
    title: { fontSize: 18, fontWeight: '600', color: colors.text },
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
      borderColor: '#008958',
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
  });
