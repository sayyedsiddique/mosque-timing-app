import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SUPPORTED_LANGUAGES, isRtlLanguage } from '../i18n/languages';
import { translate } from '../i18n/translations';
import { useAppTheme, type Palette } from '../theme';
import type { Language } from '../types';

type Props = {
  visible: boolean;
  value: Language;
  onConfirm: (language: Language) => void;
  onCancel: () => void;
};

export function LanguagePickerModal({
  visible,
  value,
  onConfirm,
  onCancel,
}: Props) {
  const { colors, mode } = useAppTheme();
  const dark = mode === 'dark';
  const styles = React.useMemo(
    () => createStyles(colors, dark),
    [colors, dark],
  );
  const [selected, setSelected] = useState<Language>(value);

  useEffect(() => {
    if (visible) {
      setSelected(value);
    }
  }, [visible, value]);

  const cancelLabel = translate(value, 'cancel');
  const okLabel = translate(value, 'ocrNoTimingsAction');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop} accessibilityViewIsModal>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
          accessibilityLabel={cancelLabel}
        />
        <View style={styles.dialog}>
          <Text accessibilityRole="header" style={styles.title}>
            {translate(value, 'language')}
          </Text>
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator
          >
            {SUPPORTED_LANGUAGES.map(item => {
              const active = item.code === selected;
              const itemRtl = isRtlLanguage(item.code);
              return (
                <Pressable
                  key={item.code}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={item.label}
                  onPress={() => setSelected(item.code)}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.radioOuter,
                      active && styles.radioOuterActive,
                    ]}
                  >
                    {active && <View style={styles.radioInner} />}
                  </View>
                  <Text
                    style={[
                      styles.label,
                      active && styles.labelActive,
                      itemRtl && styles.labelRtl,
                    ]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.actionBtn,
                pressed && styles.rowPressed,
              ]}
            >
              <Text style={styles.actionText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={okLabel}
              onPress={() => onConfirm(selected)}
              style={({ pressed }) => [
                styles.actionBtn,
                pressed && styles.rowPressed,
              ]}
            >
              <Text style={[styles.actionText, styles.actionOk]}>{okLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: Palette, dark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      justifyContent: 'center',
      paddingHorizontal: 22,
      paddingVertical: 32,
    },
    dialog: {
      maxHeight: '88%',
      borderRadius: 20,
      backgroundColor: dark ? '#111815' : '#FFFFFF',
      borderWidth: 1,
      borderColor: dark ? '#20382E' : '#E2E8E4',
      paddingTop: 18,
      paddingBottom: 10,
      shadowColor: '#000000',
      shadowOpacity: dark ? 0.45 : 0.16,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 10 },
      elevation: 10,
    },
    title: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.text,
      paddingHorizontal: 20,
      marginBottom: 8,
    },
    list: {
      flexShrink: 1,
    },
    listContent: {
      paddingVertical: 4,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 13,
      gap: 14,
    },
    rowPressed: {
      backgroundColor: dark ? 'rgba(255,255,255,0.06)' : 'rgba(13,138,90,0.07)',
    },
    radioOuter: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2.5,
      borderColor: dark ? '#6E857A' : '#5F6F52',
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioOuterActive: {
      borderColor: colors.primary,
    },
    radioInner: {
      width: 12,
      height: 12,
      borderRadius: 6,
      backgroundColor: colors.primary,
    },
    label: {
      flex: 1,
      fontSize: 17,
      color: dark ? '#DCE6E0' : '#404D36',
    },
    labelActive: {
      color: colors.text,
      fontWeight: '600',
    },
    labelRtl: {
      writingDirection: 'ltr',
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 14,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: dark ? '#1E3129' : '#E7ECE9',
    },
    actionBtn: {
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 10,
    },
    actionText: {
      fontSize: 16,
      fontWeight: '600',
      color: dark ? '#A4B5AC' : '#5F6F52',
    },
    actionOk: {
      color: colors.primary,
    },
  });
