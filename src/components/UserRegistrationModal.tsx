import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  NativeModules,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { RegistrationInput } from '../api/userApis/registration';
import { RegistrationUnavailableError } from '../api/userApis/registration';
import { STRINGS } from '../i18n/translations';
import { useAppTheme } from '../theme';
import type { Language } from '../types';
import { Button, Card } from './ui';

type Props = {
  language: Language;
  previewOnly?: boolean;
  onCancel: () => void;
  onSubmit: (input: RegistrationInput) => Promise<void>;
};

type PhoneNumberHint = { selectNumber(): Promise<string | null> };

export function UserRegistrationModal({
  language,
  previewOnly = false,
  onCancel,
  onSubmit,
}: Props) {
  const { colors } = useAppTheme();
  const t = STRINGS[language];
  const [username, setUsername] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [hintUnavailable, setHintUnavailable] = useState(false);
  const [hintLoading, setHintLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const pendingHint = useRef(false);
  const mobileInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const hint: PhoneNumberHint | undefined =
    Platform.OS === 'android' ? NativeModules.PhoneNumberHint : undefined;

  const selectNumber = async () => {
    if (!hint || pendingHint.current || busy.current) return;
    pendingHint.current = true;
    setHintLoading(true);
    setHintUnavailable(false);
    Keyboard.dismiss();
    try {
      const number = await hint.selectNumber();
      if (number) {
        setMobile(current => (current === mobile ? number : current));
        setError('');
      }
    } catch {
      setHintUnavailable(true);
    } finally {
      pendingHint.current = false;
      setHintLoading(false);
    }
  };

  const submit = async () => {
    if (previewOnly || busy.current) return;
    const name = username.trim();
    const number = parsePhoneNumberFromString(mobile.trim(), {
      extract: false,
    });
    if (!name || !mobile.trim() || !number?.isValid() || number.ext) {
      setError(
        !name
          ? t.profileUsernameRequired
          : !mobile.trim()
          ? t.profileMobileRequired
          : t.profileMobileInvalid,
      );
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setError('');
    Keyboard.dismiss();
    try {
      await onSubmit({ username: name, mobileNumber: number.number });
    } catch (failure) {
      setError(
        failure instanceof RegistrationUnavailableError
          ? t.profileUnavailable
          : t.profileCreateError,
      );
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  const cancel = () => {
    if (!busy.current) onCancel();
  };

  const inputStyle = [
    styles.input,
    { color: colors.text, borderColor: colors.border },
  ];
  return (
    <Modal visible transparent animationType="fade" onRequestClose={cancel}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        accessibilityViewIsModal
      >
        <ScrollView
          contentContainerStyle={styles.center}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.card}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.text }]}
            >
              {t.profileCreateTitle}
            </Text>
            <Text style={{ color: colors.muted }}>
              {t.profileCreateDescription}
            </Text>
            <Text style={{ color: colors.text }}>{t.profileUsername}</Text>
            <TextInput
              accessibilityLabel={t.profileUsername}
              style={inputStyle}
              value={username}
              onChangeText={setUsername}
              editable={!submitting}
              returnKeyType="next"
              onSubmitEditing={() => mobileInput.current?.focus()}
            />
            <Text style={{ color: colors.text }}>{t.profileMobile}</Text>
            <TextInput
              ref={mobileInput}
              accessibilityLabel={t.profileMobile}
              style={inputStyle}
              value={mobile}
              onChangeText={setMobile}
              keyboardType="phone-pad"
              autoComplete="tel"
              editable={!submitting}
              autoCorrect={false}
              onSubmitEditing={submit}
            />
            {hint && (
              <Button
                title={t.profileUseSim}
                outline
                disabled={submitting || hintLoading}
                onPress={selectNumber}
              />
            )}
            {hintUnavailable && (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: colors.muted }}
              >
                {t.profileHintUnavailable}
              </Text>
            )}
            {!!error && (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={{ color: colors.warning }}
              >
                {error}
              </Text>
            )}
            {submitting && (
              <View style={styles.loading}>
                <ActivityIndicator color={colors.primary} />
                <Text
                  accessibilityLiveRegion="polite"
                  style={{ color: colors.text }}
                >
                  {t.profileCreating}
                </Text>
              </View>
            )}
            <Button
              title={t.profileSubmit}
              disabled={previewOnly || submitting}
              onPress={submit}
            />
            <Button
              title={t.profileCancel}
              disabled={submitting}
              onPress={cancel}
              outline
            />
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  center: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: { width: '100%', maxWidth: 460, gap: 10 },
  title: { fontSize: 20, fontWeight: '800' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, minHeight: 44 },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
