import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  NativeModules,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import type { RegistrationInput } from '../api/userApis/registration';
import { STRINGS } from '../i18n/translations';
import { ArrowLeft, Smartphone, UserRound } from 'lucide-react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import type { Language } from '../types';

type Props = {
  language: Language;
  onCancel: () => void;
  onSubmit: (input: RegistrationInput) => Promise<void>;
};

type PhoneNumberHint = { selectNumber(): Promise<string | null> };

function localMobile(value: string) {
  const compact = value.replace(/[\s().-]/g, '');
  if (compact.startsWith('+') && !compact.startsWith('+91')) return '';
  const digits = compact.replace(/^\+91/, '').replace(/\D/g, '');
  return digits.replace(/^(?:0091|91|0)(?=\d{10}$)/, '');
}

export function UserRegistrationModal({ language, onCancel, onSubmit }: Props) {
  const t = STRINGS[language];
  const [username, setUsername] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState<
    | ''
    | 'profileUsernameRequired'
    | 'profileMobileRequired'
    | 'profileMobileInvalid'
    | 'profileHintUnavailable'
    | 'profileCreateError'
  >('');
  const shown = useRef(false);
  const edits = useRef(0);
  const [hintLoading, setHintLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false);
  const pendingHint = useRef(false);
  const mobileInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const hint: PhoneNumberHint | undefined =
    Platform.OS === 'android' ? NativeModules.PhoneNumberHint : undefined;

  const selectNumber = async (automatic = false) => {
    if (!hint || pendingHint.current || busy.current) return;
    pendingHint.current = true;
    setHintLoading(true);
    const revision = edits.current;
    Keyboard.dismiss();
    try {
      const number = await hint.selectNumber();
      if (number && revision === edits.current && !busy.current) {
        const local = localMobile(number);
        if (!/^\d{10}$/.test(local)) return;
        setMobile(local);
        setError(current =>
          current === 'profileUsernameRequired' ? current : '',
        );
      }
    } catch {
      if (!automatic && revision === edits.current)
        setError('profileHintUnavailable');
    } finally {
      pendingHint.current = false;
      setHintLoading(false);
    }
  };

  const submit = async () => {
    if (busy.current) return;
    const name = username.trim();
    const number = parsePhoneNumberFromString(mobile, {
      defaultCountry: 'IN',
      extract: false,
    });
    if (
      !name ||
      !mobile.trim() ||
      !/^[6-9]\d{9}$/.test(mobile) ||
      !number?.isValid() ||
      number.getType() !== 'MOBILE'
    ) {
      setError(
        !name
          ? 'profileUsernameRequired'
          : !mobile.trim()
          ? 'profileMobileRequired'
          : 'profileMobileInvalid',
      );
      return;
    }
    busy.current = true;
    setSubmitting(true);
    setError('');
    Keyboard.dismiss();
    try {
      await onSubmit({ username: name, mobileNumber: number.number });
    } catch {
      setError('profileCreateError');
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  };

  const cancel = () => {
    if (!busy.current) onCancel();
  };

  const phoneIcon = <Smartphone color="#b9c6c2" size={24} />;
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={cancel}
      onShow={() => {
        if (shown.current) return;
        shown.current = true;
        if (!mobile && !edits.current) selectNumber(true);
      }}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        accessibilityViewIsModal
      >
        <ScrollView
          contentContainerStyle={styles.center}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Svg
              pointerEvents="none"
              style={styles.art}
              width="100%"
              height={145}
              viewBox="0 0 360 145"
              preserveAspectRatio="none"
            >
              <Path
                d="M0 125 Q6 97 42 104 Q40 50 118 31 L180 8 L242 31 Q320 50 318 104 Q354 97 360 125 V0 H0 Z"
                fill="#032117"
                stroke="#075438"
              />
              {[18, 342].map(x => (
                <Path
                  key={x}
                  transform={`translate(${x} 62)`}
                  d="M0 -22 L6 -6 L22 0 L6 6 L0 22 L-6 6 L-22 0 L-6 -6 Z M-15 -15 H15 V15 H-15 Z"
                  stroke="#095235"
                  fill="none"
                />
              ))}
            </Svg>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.profileCancel}
              disabled={submitting}
              onPress={cancel}
              style={styles.back}
            >
              <ArrowLeft color="white" />
            </Pressable>
            <Svg width={64} height={68} viewBox="0 0 64 68">
              <Path
                d="M32 2 C44 10 62 10 62 34 Q62 59 32 66 Q2 59 2 34 C2 10 20 10 32 2Z"
                fill="#002616"
                stroke="#09aa70"
              />
              <Path
                fill="#f4cc7c"
                d="M14 47V31L17 26L20 31V38H23V34Q23 29 31 24V19H33V24Q41 29 41 34V38H44V31L47 26L50 31V47H36V43Q32 36 28 43V47Z"
              />
              <Circle cx={32} cy={18} r={1.6} fill="#f4cc7c" />
            </Svg>
            <Text accessibilityRole="header" style={styles.title}>
              {t.profileCreateTitle}
            </Text>
            <Text style={styles.description}>{t.profileCreateDescription}</Text>
            <View style={styles.field}>
              <UserRound size={24} color="#b9c6c2" />
              <View style={styles.grow}>
                <Text style={styles.label}>{t.profileUsername}</Text>
                <TextInput
                  accessibilityLabel={t.profileUsername}
                  style={styles.input}
                  value={username}
                  onChangeText={value => {
                    setUsername(value);
                    if (
                      error === 'profileUsernameRequired' ||
                      error === 'profileCreateError'
                    )
                      setError('');
                  }}
                  editable={!submitting}
                  returnKeyType="next"
                  onSubmitEditing={() => mobileInput.current?.focus()}
                />
              </View>
            </View>
            <View style={styles.field}>
              {hint ? (
                <Pressable
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={t.profileUseSim}
                  disabled={submitting || hintLoading}
                  onPress={() => selectNumber()}
                >
                  {hintLoading ? (
                    <ActivityIndicator color="#38da97" />
                  ) : (
                    phoneIcon
                  )}
                </Pressable>
              ) : (
                phoneIcon
              )}
              <View style={styles.grow}>
                <Text style={styles.label}>{t.profileMobile}</Text>

                <TextInput
                  ref={mobileInput}
                  accessibilityLabel={t.profileMobile}
                  style={styles.input}
                  value={mobile}
                  onChangeText={value => {
                    edits.current++;
                    const local = localMobile(value);
                    if (local.length > 10) return;
                    setMobile(local);
                    if (error !== 'profileUsernameRequired') setError('');
                  }}
                  placeholder="9876543210"
                  placeholderTextColor="#83918c"
                  keyboardType="number-pad"
                  autoComplete={Platform.OS === 'ios' ? 'tel' : 'tel-national'}
                  editable={!submitting}
                  autoCorrect={false}
                  onSubmitEditing={submit}
                />
              </View>
            </View>
            {!!error && (
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={styles.error}
              >
                {t[error]}
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.profileSubmit}
              disabled={submitting}
              onPress={submit}
              style={({ pressed }) => [
                styles.submit,
                pressed && styles.pressed,
              ]}
            >
              {submitting && <ActivityIndicator color="white" />}
              <Text style={styles.action}>
                {submitting ? t.profileCreating : t.profileSubmit}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.68)' },
  center: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  card: {
    width: '100%',
    maxWidth: 430,
    alignItems: 'center',
    overflow: 'hidden',
    backgroundColor: '#010d09',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: '#426058',
    paddingHorizontal: 22,
    paddingVertical: 24,
  },
  art: { position: 'absolute', top: 0 },
  back: {
    position: 'absolute',
    left: 12,
    top: 22,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: 'white',
    marginTop: 5,
    textAlign: 'center',
  },
  description: {
    fontSize: 15,
    lineHeight: 21,
    color: '#c0c9c5',
    maxWidth: 280,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 14,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    width: '100%',
    backgroundColor: '#080f0f',
    borderColor: '#44534f',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 7,
    marginTop: 12,
    minHeight: 60,
  },
  grow: { flex: 1 },
  label: { fontSize: 12, color: '#d2dbd7' },
  input: { padding: 0, color: 'white', fontSize: 16, minHeight: 26 },
  error: { color: '#ffbd98', marginTop: 12 },
  submit: {
    backgroundColor: '#00764e',
    backgroundImage: 'linear-gradient(170deg, #0ca572 0%, #00583b 100%)',
    overflow: 'hidden',
    marginTop: 24,
    borderRadius: 16,
    borderColor: '#0dc589',
    borderWidth: 1,
    width: '100%',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  pressed: { opacity: 0.75 },
  action: {
    fontWeight: '700',
    fontSize: 18,
    color: 'white',
    textAlign: 'center',
    flexShrink: 1,
  },
});
