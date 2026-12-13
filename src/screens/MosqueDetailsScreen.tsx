import { isAxiosError } from 'axios';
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
import {
  Asset,
  launchCamera,
  launchImageLibrary,
} from 'react-native-image-picker';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import Share from 'react-native-share';
import { captureRef } from 'react-native-view-shot';
import {
  Heart,
  MapPin,
  Navigation,
  ShieldCheck,
  Upload,
  Camera,
  ImagePlus,
  X,
} from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Card, Button, Pill, Empty } from '../components/ui';
import { useApp } from '../store/AppContext';
import { UserRegistrationModal } from '../components/UserRegistrationModal';
import type {
  RegistrationInput,
  RegistrationSession,
} from '../api/userApis/registration';
import { queryClient } from '../config/queryClient';
import {
  contributionHistoryKey,
  saveContribution,
} from '../services/contributionHistory';
import { buildPrayerTimingPayload } from '../utils/prayerTimingSubmission';
import { Mosque, UpdateMosquePrayerTimingsPayload } from '../types';
import { useAppTheme, type Palette } from '../theme';
import { RootStackParamList } from '../navigation/types';
import { STRINGS } from '../i18n/translations';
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
import { extractPrayerTimes } from '../services/geminiService';
import { extractPrayerTimesWithOpenAI } from '../services/openAIService';
import { recognizeImageWithOpenRouter } from '../services/openRouterService';

type Props = NativeStackScreenProps<RootStackParamList, 'MosqueDetails'>;
const previewRegistrationWithIncompleteTimings = __DEV__;
export function MosqueDetailsScreen({ route }: Props) {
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
  const [ocrText, setOcrText] = useState<string>();
  const [extractedTimings, setExtractedTimings] = useState<
    ExtractedPrayerTiming[]
  >([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [pendingTimings, setPendingTimings] = useState<
    UpdateMosquePrayerTimingsPayload | 'preview' | null
  >(null);
  const saveInProgress = useRef(false);
  const prayerCard = useRef<React.ComponentRef<typeof View>>(null);
  const shareInProgress = useRef(false);
  const operationInProgress = useRef(false);
  const latestRefresh = useRef(refresh);
  const t = (k: string) => STRINGS[settings.language][k] ?? k;

  useEffect(() => {
    latestRefresh.current = refresh;
  }, [refresh]);
  useEffect(() => {
    setMosque(mosqueDetails);
  }, [mosqueDetails]);

  const recognizeImage = async (uri: string) => {
    setIsOcrLoading(true);
    setOcrError(undefined);
    setOcrText(undefined);
    try {
      const result = await TextRecognition.recognize(uri);
      console.log('Extracted Text result: ', result);
      const lines = getOcrLines(result);
      const extractedText =
        result.text?.trim() ?? lines.map(line => line.text).join('\n');
      setOcrText(extractedText);
      setExtractedTimings(applyAzaanDefaults(parsePrayerTimings(lines)));
    } catch (error) {
      console.error('OCR processing failed:', error);
      setOcrError(
        'Text recognition failed. Please try again or choose another image.',
      );
    } finally {
      setIsOcrLoading(false);
    }
  };

  const imageUploadAndGetURL = async (image: Asset) => {
    console.log('imageUploadAndGetURL image ', image);
    setIsOcrLoading(true);
    try {
      const response = await uploadMosqueImage(image);

      console.log('Image upload response:', response);
      if ([200, 201].includes(response.status)) {
        const detectedTimes = response?.data?.ocr?.detectedTimes;
        console.log('detectedTimes ', detectedTimes);
      }

      return response;
    } catch (error) {
      console.error('Image upload failed:', error);
      throw error;
    } finally {
      setIsOcrLoading(false);
    }
  };

  const chooseImage = async (source: 'gallery' | 'camera') => {
    if (operationInProgress.current) return;

    operationInProgress.current = true;
    setOcrError(undefined);
    setOcrText(undefined);
    setExtractedTimings([]);

    try {
      const response =
        source === 'gallery'
          ? await launchImageLibrary({
              mediaType: 'photo',
              selectionLimit: 1,
              includeBase64: true,
              quality: 0.8,
            })
          : await launchCamera({
              mediaType: 'photo',
              saveToPhotos: false,
              includeBase64: true,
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

      console.log('uri ', uri);
      if (!uri) {
        Alert.alert(
          'Image unavailable',
          'No image URI was returned. Please try again.',
        );
        return;
      }
      setImageUri(uri);

      if (!image?.base64) {
        throw new Error('Image data not available');
      }

      // const result = await extractPrayerTimes(
      //   image.base64,
      //   image.type || 'image/jpeg',
      // );

      // console.log('Extracted Prayer Times:', result);

      const result: any = await recognizeImageWithOpenRouter(
        image.base64,
        image.type || 'image/jpeg',
      );

      console.log('OpenRouter Full Response:', JSON.stringify(result, null, 2));

      console.log('HTTP Status:', response?.status);
      console.log('Model:', result?.model);
      console.log('Provider:', result?.provider);
      console.log('Choices:', result?.choices);
      console.log('Usage:', result?.usage);
      console.log('Finish Reason:', result?.choices?.[0]?.finish_reason);
      console.log('Message:', result?.choices?.[0]?.message);

      setOcrText(result.text);

      setUploadedImageUrl(undefined);
      const upload = await imageUploadAndGetURL(image);
      const url = upload.data?.imageUrl ?? upload.data?.url;
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        setUploadedImageUrl(url);
      }
      await recognizeImage(uri);
    } catch (error) {
      console.error(`Image ${source} failed:`, error);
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
      operationInProgress.current = false;
    }
  };

  const showImageOptions = () =>
    Alert.alert('Recognize text from image', 'Choose an image source', [
      { text: 'Choose from Gallery', onPress: () => chooseImage('gallery') },
      { text: 'Take Photo', onPress: () => chooseImage('camera') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const removeImage = () => {
    setImageUri(undefined);
    setUploadedImageUrl(undefined);
    setOcrError(undefined);
    setOcrText(undefined);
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
      await updateMosquePrayerTimingsApi(payload, session.accessToken);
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
      let historySaved = true;
      try {
        await saveContribution(
          session.user.id,
          payload,
          mosque?.address ?? '',
          payload.imageUrl ? undefined : imageUri,
        );
        queryClient.invalidateQueries({
          queryKey: contributionHistoryKey(session.user.id),
        });
      } catch {
        historySaved = false;
      }
      Alert.alert(
        t('timingsSavedTitle'),
        historySaved
          ? t('timingsSavedBody')
          : 'Timings were saved, but this update could not be added to History on this device.',
      );
      await latestRefresh.current().catch(() => {});
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 401) {
        await registration.invalidate(session);
        Alert.alert(t('timingsSaveError'), t('profileSessionExpired'));
      } else {
        Alert.alert(t('timingsSaveError'), t('timingsSaveRetry'));
      }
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
      if (
        previewRegistrationWithIncompleteTimings &&
        !registration.getSession()
      ) {
        setPendingTimings('preview');
        return;
      }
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
    if (!pendingTimings || pendingTimings === 'preview') return;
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
  const fav = favorites.includes(mosque.placeId);
  return (
    <Screen>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        <Card style={s.hero}>
          <View style={s.heroTop}>
            <View style={s.icon}>
              <MapPin size={23} color={colors.onFilled} />
            </View>
            <View style={s.identity}>
              <View style={s.nameRow}>
                <Text accessibilityRole="header" style={s.name}>
                  {mosque.name}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={fav ? t('removeFavorite') : t('favorite')}
                  onPress={() => toggleFavorite(mosque.placeId)}
                  style={({ pressed }) => [s.favorite, pressed && s.pressed]}
                >
                  <Heart
                    size={21}
                    color={colors.onFilled}
                    fill={fav ? colors.onFilled : 'none'}
                  />
                </Pressable>
              </View>
              <Text style={s.address}>{mosque.address}</Text>
            </View>
          </View>
          <View style={s.heroMeta}>
            <Pill
              label={mosque.isVerified ? t('verified') : t('unverified')}
              verified={mosque.isVerified}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Opens map directions"
              hitSlop={10}
              onPress={() => showDirections(mosque)}
              style={({ pressed }) => [s.directions, pressed && s.pressed]}
            >
              <Navigation size={13} color={colors.warning} />
              <Text style={s.distance}>
                {mosque.distanceKm.toFixed(2)} km away
              </Text>
            </Pressable>
          </View>
        </Card>
        <Text style={s.heading}>Upload timetable image</Text>

        {!imageUri ? (
          <Pressable onPress={showImageOptions} style={s.uploadZone}>
            <View style={s.uploadIconCircle}>
              <Upload size={24} color={colors.primary} />
            </View>
            <Text style={s.uploadTitle}>Upload Document</Text>
            <Text style={s.uploadHint}>
              Take a photo or choose from gallery
            </Text>
            <View style={s.uploadActions}>
              <Pressable
                style={s.uploadActionBtn}
                onPress={() => chooseImage('camera')}
              >
                <Camera size={16} color={colors.primary} />
                <Text style={s.uploadActionText}>Camera</Text>
              </Pressable>
              <Pressable
                style={s.uploadActionBtn}
                onPress={() => chooseImage('gallery')}
              >
                <ImagePlus size={16} color={colors.primary} />
                <Text style={s.uploadActionText}>Gallery</Text>
              </Pressable>
            </View>
          </Pressable>
        ) : (
          <View style={s.imagePreview}>
            <Image
              source={{ uri: imageUri }}
              style={s.previewImage}
              resizeMode="contain"
            />
            <Pressable style={s.removeBtn} onPress={removeImage}>
              <X size={16} color={colors.warning} />
              <Text style={s.removeBtnText}>Remove image</Text>
            </Pressable>
            <Pressable style={s.changeBtn} onPress={showImageOptions}>
              <Upload size={14} color={colors.primary} />
              <Text style={s.changeBtnText}>Change image</Text>
            </Pressable>
          </View>
        )}
        {isOcrLoading ? (
          <View style={s.ocrStatus}>
            <ActivityIndicator color={colors.primary} />
            <Text style={s.ocrDescription}>Recognizing text…</Text>
          </View>
        ) : null}
        {ocrError ? <Text style={s.ocrError}>{ocrError}</Text> : null}
        {ocrText !== undefined &&
        !isOcrLoading &&
        extractedTimings.length === 0 ? (
          <Text style={s.ocrDescription}>
            No prayer names were detected. Try a clearer image or run OCR again.
          </Text>
        ) : null}
        {ocrError && imageUri ? (
          <Button
            title="Retry OCR"
            outline
            onPress={() => recognizeImage(imageUri)}
          />
        ) : null}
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
        <Text style={s.updated}>
          {t('updated')}: {mosque.lastUpdated ?? '—'}
        </Text>

        {!mosque.timingAvailable || mosque.prayerTimings.length === 0 ? (
          <Empty
            title={t('unavailable')}
            description="Timing submission will be added in a future version."
          />
        ) : (
          <>
            <View
              ref={prayerCard}
              collapsable={false}
              style={shareStyles.frame}
            >
              <View style={shareStyles.card}>
                <Text accessibilityRole="header" style={shareStyles.title}>
                  {mosque.name}
                </Text>
                <Text style={shareStyles.subtitle}>
                  {t('dailyPrayerTimings')}
                </Text>
                <View style={shareStyles.table}>
                  <View style={shareStyles.row}>
                    <Text style={[shareStyles.prayer, shareStyles.header]}>
                      {t('prayerColumn')}
                    </Text>
                    <Text style={[shareStyles.time, shareStyles.header]}>
                      {t('azaan')}
                    </Text>
                    <Text style={[shareStyles.time, shareStyles.header]}>
                      {t('jamaat')}
                    </Text>
                  </View>
                  {mosque.prayerTimings.map(p => (
                    <View key={p.prayer} style={shareStyles.row}>
                      <Text style={shareStyles.prayer}>{p.prayer}</Text>
                      <Text style={shareStyles.time}>
                        {p.azaan?.trim() || '—'}
                      </Text>
                      <Text style={shareStyles.time}>
                        {p.jamaat?.trim() || '—'}
                      </Text>
                    </View>
                  ))}
                </View>
                <Text style={shareStyles.footer}>ChatMosqueFinder</Text>
              </View>
            </View>
            <View style={s.shareAction}>
              <Button
                title={t(isSharing ? 'timingsSharing' : 'timingsShareWhatsApp')}
                onPress={sharePrayerTimings}
                disabled={isSharing}
              />
            </View>
          </>
        )}
        <View style={s.disclaimer}>
          <ShieldCheck color={colors.warning} size={16} />
          <Text style={s.disclaimerText}>
            Demo timings only. This sample does not verify any real mosque
            schedule.
          </Text>
        </View>
        <View style={{ height: 25 }} />
      </ScrollView>
      {pendingTimings && (
        <UserRegistrationModal
          language={settings.language}
          onCancel={() => setPendingTimings(null)}
          onSubmit={registerAndSave}
          previewOnly={pendingTimings === 'preview'}
        />
      )}
    </Screen>
  );
}
const createStyles = (colors: Palette) =>
  StyleSheet.create({
    content: { paddingTop: 12 },
    hero: {
      backgroundColor: colors.filled,
      borderColor: colors.greenBorder,
      padding: 18,
    },
    heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    icon: {
      width: 46,
      height: 46,
      borderRadius: 15,
      backgroundColor: 'rgba(255,255,255,0.15)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    identity: { flex: 1 },
    nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    name: { flex: 1, fontSize: 23, fontWeight: '800', color: colors.onFilled },
    address: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.onFilledMuted,
      marginTop: 5,
    },
    heroMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginTop: 14,
    },
    directions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 99,
      backgroundColor: colors.softWarning,
      flexShrink: 1,
    },
    distance: {
      flexShrink: 1,
      fontSize: 10,
      color: colors.warning,
      fontWeight: '700',
    },
    favorite: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.15)',
    },
    pressed: { opacity: 0.8 },
    heading: {
      fontSize: 17,
      fontWeight: '800',
      color: colors.text,
      marginTop: 25,
    },
    ocrDescription: { fontSize: 12, color: colors.muted, marginVertical: 8 },
    uploadZone: {
      marginTop: 14,
      borderWidth: 1.5,
      borderColor: colors.primary,
      borderStyle: 'dashed',
      borderRadius: 16,
      backgroundColor: colors.softGreen,
      paddingVertical: 32,
      paddingHorizontal: 20,
      alignItems: 'center',
    },
    uploadIconCircle: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    uploadTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.text,
    },
    uploadHint: {
      fontSize: 11,
      color: colors.muted,
      marginTop: 4,
      marginBottom: 18,
    },
    uploadActions: {
      flexDirection: 'row',
      gap: 12,
    },
    uploadActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    uploadActionText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.primary,
    },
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
    updated: {
      fontSize: 11,
      color: colors.muted,
      marginTop: 25,
      marginBottom: 8,
    },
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
    shareAction: { marginTop: 12 },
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
    disclaimer: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'flex-start',
      marginTop: 14,
      padding: 12,
      backgroundColor: colors.softWarning,
      borderRadius: 12,
    },
    disclaimerText: {
      flex: 1,
      fontSize: 10,
      color: colors.warningText,
      lineHeight: 15,
    },
  });

const shareStyles = StyleSheet.create({
  frame: { backgroundColor: '#1F1F1F', padding: 6 },
  card: { backgroundColor: '#0B5741', borderRadius: 12, padding: 12 },
  title: {
    color: '#FFFFFF',
    fontSize: 21,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    color: '#CDE4DA',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
  },
  table: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#579580',
    marginVertical: 14,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 7,
  },
  prayer: { flex: 1.5, color: '#FFFFFF', fontSize: 14 },
  time: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  header: { fontWeight: '700' },
  footer: { color: '#CDE4DA', fontSize: 12, textAlign: 'center' },
});
