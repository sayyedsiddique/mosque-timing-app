import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import { MapPin, ShieldCheck } from 'lucide-react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen, Card, Button, Pill, Empty } from '../components/ui';
import { useApp } from '../store/AppContext';
import {
  getMosqueDetails,
  updateMosquePrayerTimings,
} from '../services/mosqueService';
import { Mosque, PrayerTiming } from '../types';
import { COLORS } from '../theme';
import { RootStackParamList } from '../navigation/types';
import { STRINGS } from '../i18n/translations';
import { PRAYERS } from '../utils/prayerConfig';
import {
  ExtractedPrayerTiming,
  getOcrLines,
  parsePrayerTimings,
} from '../utils/prayerTimingParser';
type Props = NativeStackScreenProps<RootStackParamList, 'MosqueDetails'>;
export function MosqueDetailsScreen({ route }: Props) {
  const { favorites, toggleFavorite, settings } = useApp();
  const [mosque, setMosque] = useState<Mosque>();
  const [imageUri, setImageUri] = useState<string>();
  const [isOcrLoading, setIsOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string>();
  const [ocrText, setOcrText] = useState<string>();
  const [extractedTimings, setExtractedTimings] = useState<
    ExtractedPrayerTiming[]
  >([]);
  const [isSaving, setIsSaving] = useState(false);
  const operationInProgress = useRef(false);
  const t = (k: string) => STRINGS[settings.language][k] ?? k;
  useEffect(() => {
    getMosqueDetails(route.params.placeId).then(setMosque);
  }, [route.params.placeId]);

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
      setExtractedTimings(parsePrayerTimings(lines));
    } catch (error) {
      console.error('OCR processing failed:', error);
      setOcrError(
        'Text recognition failed. Please try again or choose another image.',
      );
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
          ? await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 })
          : await launchCamera({ mediaType: 'photo', saveToPhotos: false });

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

      const uri = response.assets?.[0]?.uri;
      if (!uri) {
        Alert.alert(
          'Image unavailable',
          'No image URI was returned. Please try again.',
        );
        return;
      }

      setImageUri(uri);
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
        row.prayer === prayer ? { ...row, [field]: value } : row,
      ),
    );
  const saveTimings = async () => {
    const validTime =
      /^(?:(?:0?[1-9]|1[0-2]):[0-5]\d\s?(?:AM|PM)|(?:[01]?\d|2[0-3])[:.][0-5]\d)$/i;
    if (
      !extractedTimings.every(
        row =>
          validTime.test(row.azaan.trim()) && validTime.test(row.jamaat.trim()),
      )
    ) {
      Alert.alert(
        'Timings incomplete',
        'Enter a valid Azaan and Jamaat time for all six prayers before saving.',
      );
      return;
    }
    setIsSaving(true);
    try {
      const updated = await updateMosquePrayerTimings(
        mosque!.placeId,
        extractedTimings as PrayerTiming[],
      );
      setMosque(updated);
      Alert.alert(
        'Timings saved',
        'Prayer timings were updated for this mosque.',
      );
    } catch (error) {
      Alert.alert(
        'Could not save timings',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };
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
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <View style={s.icon}>
            <MapPin size={27} color={COLORS.primary} />
          </View>
          <Text style={s.name}>{mosque.name}</Text>
          <Text style={s.address}>{mosque.address}</Text>
          <Text style={s.distance}>{mosque.distanceKm.toFixed(2)} km away</Text>
          <View style={{ marginTop: 10 }}>
            <Pill
              label={mosque.isVerified ? t('verified') : t('unverified')}
              verified={mosque.isVerified}
            />
          </View>
        </View>
        <Button
          title={fav ? t('removeFavorite') : t('favorite')}
          outline
          onPress={() => toggleFavorite(mosque.placeId)}
        />
        <Text style={s.heading}>Read text from an image</Text>
        <Text style={s.ocrDescription}>
          Choose a photo or take one to recognize its text on this device.
        </Text>
        <Button
          title={imageUri ? 'Change image' : 'Choose image or take photo'}
          outline
          onPress={showImageOptions}
        />
        {imageUri ? (
          <View style={s.imagePreview}>
            <Image
              source={{ uri: imageUri }}
              style={s.previewImage}
              resizeMode="contain"
            />
            <Button title="Remove image" outline onPress={removeImage} />
          </View>
        ) : null}
        {isOcrLoading ? (
          <View style={s.ocrStatus}>
            <ActivityIndicator color={COLORS.primary} />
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
                    onChangeText={v => updateExtracted(row.prayer, 'azaan', v)}
                  />
                  <TextInput
                    style={s.timeInput}
                    value={row.jamaat}
                    placeholder="Jamaat"
                    onChangeText={v => updateExtracted(row.prayer, 'jamaat', v)}
                  />
                </View>
              ))}
            </Card>
            <Button
              title={isSaving ? 'Saving…' : 'Save timings'}
              onPress={() => {
                if (!isSaving) saveTimings();
              }}
            />
          </>
        ) : null}
        <Text style={s.heading}>Daily prayer timings</Text>
        <Text style={s.updated}>
          {t('updated')}: {mosque.lastUpdated ?? '—'}
        </Text>
        {!mosque.timingAvailable ? (
          <Empty
            title={t('unavailable')}
            description="Timing submission will be added in a future version."
          />
        ) : (
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            <View style={s.tableHead}>
              <Text style={s.head}>Prayer</Text>
              <Text style={s.head}>{t('azaan')}</Text>
              <Text style={s.head}>{t('jamaat')}</Text>
            </View>
            {mosque.prayerTimings.map((p, i) => (
              <View
                key={p.prayer}
                style={[s.row, i === 4 && { borderBottomWidth: 0 }]}
              >
                <Text style={s.prayer}>{p.prayer}</Text>
                <Text style={s.time}>{p.azaan}</Text>
                <Text style={s.jamaat}>{p.jamaat}</Text>
              </View>
            ))}
          </Card>
        )}
        <View style={s.disclaimer}>
          <ShieldCheck color={COLORS.warning} size={16} />
          <Text style={s.disclaimerText}>
            Demo timings only. This sample does not verify any real mosque
            schedule.
          </Text>
        </View>
        <View style={{ height: 25 }} />
      </ScrollView>
    </Screen>
  );
}
const s = StyleSheet.create({
  hero: { alignItems: 'center', paddingVertical: 24 },
  icon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: COLORS.softGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  name: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  address: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 6,
    textAlign: 'center',
  },
  distance: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '700',
    marginTop: 8,
  },
  heading: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 25,
  },
  ocrDescription: { fontSize: 12, color: COLORS.muted, marginVertical: 8 },
  imagePreview: { marginTop: 12, gap: 10 },
  previewImage: {
    width: '100%',
    height: 220,
    borderRadius: 14,
    backgroundColor: '#F0F6F2',
  },
  ocrStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  ocrError: { fontSize: 12, color: COLORS.warning, marginTop: 8 },
  updated: { fontSize: 11, color: COLORS.muted, marginVertical: 8 },
  tableHead: { flexDirection: 'row', padding: 14, backgroundColor: '#F0F6F2' },
  head: {
    flex: 1,
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.muted,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 6,
  },
  timeInput: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 8,
    fontSize: 12,
    color: COLORS.text,
    textAlign: 'center',
  },
  prayer: { flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.text },
  time: { flex: 1, fontSize: 12, color: COLORS.muted, textAlign: 'center' },
  jamaat: {
    flex: 1,
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '800',
    textAlign: 'center',
  },
  disclaimer: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginTop: 14,
    padding: 12,
    backgroundColor: COLORS.softWarning,
    borderRadius: 12,
  },
  disclaimerText: { flex: 1, fontSize: 10, color: '#80601D', lineHeight: 15 },
});
