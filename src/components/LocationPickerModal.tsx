import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ChevronRight,
  Clock,
  LocateFixed,
  MapPin,
  Search,
  X,
} from 'lucide-react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  createSessionToken,
  formatDistanceBadge,
  loadRecentLocations,
  removeRecentLocation,
  resolvePlaceDetails,
  searchPlaces,
  type PlacePrediction,
  type SelectedLocation,
} from '../services/locationSearchService';
import type { Coordinates } from '../services/locationService';
import { useAppTheme, type Palette } from '../theme';
import type { Language } from '../types';
import { distanceBetweenKm } from '../utils/distanceCalculator';

type Props = {
  visible: boolean;
  language: Language;
  liveCoordinates: Coordinates | null;
  liveAddress?: string | null;
  onClose: () => void;
  onSelectLocation: (location: SelectedLocation) => void;
  onUseCurrentLocation: () => void;
};

export function LocationPickerModal({
  visible,
  language,
  liveCoordinates,
  liveAddress,
  onClose,
  onSelectLocation,
  onUseCurrentLocation,
}: Props) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const insets = React.useContext(SafeAreaInsetsContext) ?? {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  };
  const styles = useMemo(
    () => createStyles(colors, dark, insets.bottom),
    [colors, dark, insets.bottom],
  );

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlacePrediction[]>([]);
  const [recents, setRecents] = useState<SelectedLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const sessionTokenRef = useRef<string>(createSessionToken());

  useEffect(() => {
    if (!visible) return;
    sessionTokenRef.current = createSessionToken();
    setQuery('');
    setResults([]);
    setError('');
    setResolvingId(null);
    loadRecentLocations()
      .then(setRecents)
      .catch(() => setRecents([]));
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      setError('');
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      setError('');
      searchPlaces(trimmed, {
        origin: liveCoordinates,
        language,
        sessionToken: sessionTokenRef.current,
        signal: controller.signal,
      })
        .then(items => {
          if (controller.signal.aborted) return;
          setResults(items);
          setSearching(false);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setResults([]);
          setError('Could not search locations. Check your connection and try again.');
          setSearching(false);
        });
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, visible, liveCoordinates, language]);

  const handleSelectPrediction = async (prediction: PlacePrediction) => {
    if (resolvingId) return;
    setResolvingId(prediction.id);
    setError('');
    try {
      const resolved = await resolvePlaceDetails(prediction, {
        sessionToken: sessionTokenRef.current,
      });
      if (!resolved) {
        setError('Could not load details for that location. Please try another.');
        return;
      }
      sessionTokenRef.current = createSessionToken();
      onSelectLocation(resolved);
    } catch {
      setError('Could not load details for that location. Please try again.');
    } finally {
      setResolvingId(null);
    }
  };

  const handleRemoveRecent = async (item: SelectedLocation) => {
    const updated = await removeRecentLocation(item);
    setRecents(updated);
  };

  const showResults = query.trim().length >= 2;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        accessibilityViewIsModal
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close location picker"
        />

        <View style={styles.closeBtnWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
          >
            <X size={20} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.sheet}>
          <View style={styles.handle} />
          <Text accessibilityRole="header" style={styles.title}>
            Select location
          </Text>

          <View style={styles.searchWrap}>
            <Search size={18} color={colors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search for area, street name..."
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              returnKeyType="search"
              autoCorrect={false}
              clearButtonMode="never"
              accessibilityLabel="Search for area, street name"
            />
            {searching ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setQuery('')}
                hitSlop={8}
              >
                <X size={16} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use your current location"
              onPress={onUseCurrentLocation}
              style={({ pressed }) => [
                styles.currentCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.currentIcon}>
                <LocateFixed size={20} color={colors.primary} />
              </View>
              <View style={styles.rowText}>
                <Text style={styles.currentTitle}>Use your current location</Text>
                {liveAddress ? (
                  <Text numberOfLines={1} style={styles.rowSub}>
                    {liveAddress}
                  </Text>
                ) : null}
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            {showResults ? (
              results.length > 0 ? (
                <View style={styles.resultsCard}>
                  {results.map((item, index) => {
                    const badge = formatDistanceBadge(item.distanceKm);
                    const busy = resolvingId === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.title}, ${item.subtitle}`}
                        disabled={Boolean(resolvingId)}
                        onPress={() => {
                          void handleSelectPrediction(item);
                        }}
                        style={({ pressed }) => [
                          styles.resultRow,
                          index > 0 && styles.divider,
                          pressed && styles.rowPressed,
                        ]}
                      >
                        <View style={styles.pinCol}>
                          <View style={styles.pinCircle}>
                            {busy ? (
                              <ActivityIndicator
                                size="small"
                                color={colors.primary}
                              />
                            ) : (
                              <MapPin size={18} color={colors.primary} />
                            )}
                          </View>
                          {badge ? (
                            <Text style={styles.distanceText}>{badge}</Text>
                          ) : null}
                        </View>
                        <View style={styles.rowText}>
                          <Text numberOfLines={1} style={styles.rowTitle}>
                            {item.title}
                          </Text>
                          {item.subtitle ? (
                            <Text numberOfLines={2} style={styles.rowSub}>
                              {item.subtitle}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : !searching && !error ? (
                <Text style={styles.emptyText}>
                  No matching locations found. Try a nearby area or landmark.
                </Text>
              ) : null
            ) : recents.length > 0 ? (
              <View style={styles.recentSection}>
                <Text style={styles.sectionLabel}>Recent locations</Text>
                <View style={styles.resultsCard}>
                  {recents.map((item, index) => {
                    const badge = liveCoordinates
                      ? formatDistanceBadge(
                          distanceBetweenKm(liveCoordinates, item),
                        )
                      : null;
                    return (
                      <Pressable
                        key={`${item.placeId ?? item.latitude}-${item.longitude}`}
                        accessibilityRole="button"
                        accessibilityLabel={`${item.name}, ${item.address}`}
                        onPress={() => onSelectLocation(item)}
                        style={({ pressed }) => [
                          styles.resultRow,
                          index > 0 && styles.divider,
                          pressed && styles.rowPressed,
                        ]}
                      >
                        <View style={styles.pinCol}>
                          <View style={styles.pinCircle}>
                            <Clock size={16} color={colors.primary} />
                          </View>
                          {badge ? (
                            <Text style={styles.distanceText}>{badge}</Text>
                          ) : null}
                        </View>
                        <View style={styles.rowText}>
                          <Text numberOfLines={1} style={styles.rowTitle}>
                            {item.name}
                          </Text>
                          <Text numberOfLines={2} style={styles.rowSub}>
                            {item.address}
                          </Text>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Remove ${item.name}`}
                          hitSlop={10}
                          onPress={() => {
                            void handleRemoveRecent(item);
                          }}
                          style={styles.removeBtn}
                        >
                          <X size={15} color={colors.muted} />
                        </Pressable>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (colors: Palette, dark: boolean, bottomInset: number) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
    },
    closeBtnWrap: {
      alignItems: 'center',
      marginBottom: 12,
    },
    closeBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: dark ? '#18221E' : '#FFFFFF',
      borderWidth: 1,
      borderColor: dark ? '#273A32' : '#E2E8E4',
    },
    sheet: {
      maxHeight: '82%',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: dark ? '#0D1411' : '#F6F8F7',
      paddingTop: 10,
      paddingHorizontal: 16,
      paddingBottom: Math.max(bottomInset, 16),
    },
    handle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: dark ? '#2B3E36' : '#CBD5D0',
      marginBottom: 12,
    },
    title: {
      fontSize: 19,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 12,
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: dark ? '#15201C' : '#FFFFFF',
      borderWidth: 1,
      borderColor: dark ? '#253830' : '#DCE4DF',
      borderRadius: 14,
      paddingHorizontal: 14,
      height: 48,
      marginBottom: 12,
    },
    searchInput: {
      flex: 1,
      fontSize: 15,
      color: colors.text,
      paddingVertical: 0,
    },
    scroll: {
      flexShrink: 1,
    },
    scrollContent: {
      paddingBottom: 12,
      gap: 12,
    },
    currentCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 16,
      backgroundColor: dark ? '#13201A' : '#FFFFFF',
      borderWidth: 1,
      borderColor: dark ? '#1E3A2E' : '#DCE9E2',
    },
    currentIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: dark ? '#0D2F22' : '#E6F4EE',
    },
    currentTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.primary,
    },
    recentSection: {
      gap: 8,
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.muted,
      paddingHorizontal: 4,
    },
    resultsCard: {
      borderRadius: 16,
      backgroundColor: dark ? '#131D19' : '#FFFFFF',
      borderWidth: 1,
      borderColor: dark ? '#22332C' : '#E2E8E4',
      overflow: 'hidden',
    },
    resultRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    divider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: dark ? '#22332C' : '#E6ECE8',
    },
    pinCol: {
      width: 48,
      alignItems: 'center',
      gap: 4,
    },
    pinCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: dark ? '#1A2922' : '#EEF5F1',
    },
    distanceText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.muted,
    },
    rowText: {
      flex: 1,
      gap: 2,
    },
    rowTitle: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.text,
    },
    rowSub: {
      fontSize: 13,
      color: colors.muted,
    },
    removeBtn: {
      padding: 4,
    },
    emptyText: {
      textAlign: 'center',
      fontSize: 14,
      color: colors.muted,
      paddingVertical: 24,
      paddingHorizontal: 16,
    },
    errorText: {
      fontSize: 13,
      color: colors.warning,
      paddingHorizontal: 4,
    },
    pressed: {
      opacity: 0.78,
    },
    rowPressed: {
      backgroundColor: dark ? 'rgba(255,255,255,0.05)' : 'rgba(13,138,90,0.06)',
    },
  });
