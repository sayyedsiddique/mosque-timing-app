import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useApp } from '../store/AppContext';
import { useAppTheme } from '../theme';
import { STRINGS } from '../i18n/translations';
import { isRtlLanguage } from '../i18n/languages';
import { authLabels } from './labels';
import { googleToken, statusOf, type Operation } from './client';
import { useMockAuth, useDemoGoogle } from './mode';
import type { RegistrationSession } from '../api/userApis/registration';

type Screen = Operation | 'OPTIONS' | 'RESET_GOOGLE';
type Props = {
  onClose: () => void;
  onLogin?: (session: RegistrationSession) => void;
};
export function AccountEntry() {
  const { registration, settings } = useApp();
  const { colors } = useAppTheme();
  const [visible, setVisible] = useState(false);
  if (!registration.perform || registration.status !== 'ready') return null;
  const l = authLabels(settings.language);
  const t = STRINGS[settings.language];
  return (
    <View style={s.entry}>
      <Pressable
        accessibilityRole="button"
        onPress={() => setVisible(true)}
        style={[s.button, { backgroundColor: colors.softGreen }]}
      >
        <Text style={[s.label, { color: colors.text }]}>
          {registration.user
            ? t.profile + '  ·  ' + t.settings
            : l.login + '  /  ' + t.profileSubmit}
          {useMockAuth ? '  ·  DEMO' : ''}
        </Text>
      </Pressable>
      {visible && <AccountModal onClose={() => setVisible(false)} />}
    </View>
  );
}
export function AccountModal({ onClose, onLogin }: Props) {
  const {
    registration,
    settings: { language },
  } = useApp();
  const { user, perform } = registration;
  const { colors, mode } = useAppTheme();
  const l = authLabels(language),
    t = STRINGS[language];
  const [screen, setScreen] = useState<Screen>(user ? 'OPTIONS' : 'LOGIN');
  const [values, setValues] = useState<Record<string, string>>({});
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [backup, setBackup] = useState('');
  const lock = useRef(false);
  const titles: Record<Screen, string> = {
    LOGIN: l.login,
    GOOGLE: l.google,
    REGISTER: t.profileSubmit,
    RESET: l.reset,
    RESET_GOOGLE: l.reset + ' · Google',
    CHANGE_PIN: l.change,
    RECOVERY: l.code,
    LINK_GOOGLE: l.link + ' Google',
    LINK_MOBILE: l.link + ' · ' + t.profileMobile,
    OPTIONS: t.profile,
  };
  const go = (next: Screen) => {
    setValues({});
    setShown({});
    setError('');
    setScreen(next);
  };
  const close = () => {
    if (!lock.current) onClose();
  };
  const needsPhone = ['LOGIN', 'REGISTER', 'LINK_MOBILE', 'RESET'].includes(
    screen,
  );
  const needsCurrent = ['CHANGE_PIN', 'LINK_GOOGLE', 'RECOVERY'].includes(
    screen,
  );
  const newPin = [
    'REGISTER',
    'RESET',
    'RESET_GOOGLE',
    'LINK_MOBILE',
    'CHANGE_PIN',
  ].includes(screen);
  const send = async (action: Screen) => {
    if (!perform || lock.current || action === 'OPTIONS') return;
    const data: Record<string, string> = {};
    if (action !== 'GOOGLE') {
      if (action === 'REGISTER') {
        data.username = values.name?.trim();
        if (!data.username) return setError(t.profileUsernameRequired);
      }
      if (needsPhone) {
        const phone = parsePhoneNumberFromString(
          values.phone?.trim() || '',
          'IN',
        );
        if (
          !phone?.isValid() ||
          phone.country !== 'IN' ||
          phone.getType() !== 'MOBILE'
        )
          return setError(t.profileMobileInvalid);
        data.phoneNumber = phone.number;
      }
      if (needsCurrent) {
        if (!values.current) return setError(l.invalid);
        data.currentPin = values.current;
      }
      if (action === 'RESET') {
        data.recoveryCode = values.code?.trim();
        if (!data.recoveryCode) return setError(l.invalid);
      }
      if (newPin || action === 'LOGIN') {
        const pin = values.pin || '';
        if (
          !/^\d{8,12}$/.test(pin) ||
          (newPin &&
            (/^(\d)\1+$/.test(pin) ||
              '01234567890123456789'.includes(pin) ||
              '98765432109876543210'.includes(pin)))
        )
          return setError(l.invalid + ' PIN (8–12)');
        if (newPin && values.confirm !== pin) return setError(l.mismatch);
        data[
          action.startsWith('RESET') || action === 'CHANGE_PIN'
            ? 'newPin'
            : 'pin'
        ] = pin;
      }
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (
        ['GOOGLE', 'LINK_GOOGLE', 'LINK_MOBILE', 'RESET_GOOGLE'].includes(
          action,
        )
      ) {
        const idToken = await googleToken();
        if (!idToken) return;
        data.idToken = idToken;
      }
      const result = await perform(
        action === 'RESET_GOOGLE' ? 'RESET' : action,
        data,
      );
      if (typeof result === 'string') {
        setValues({});
        setBackup(result);
        return;
      }
      if (!result) {
        go('LOGIN');
        Alert.alert(l.login, '✓ ' + l.change);
        return;
      }
      onClose();
      onLogin?.(result);
    } catch (e) {
      const status = statusOf(e);
      setError(
        (e instanceof Error && e.message === 'google-configuration') ||
          String((e as { code?: string })?.code) === '10'
          ? 'Google Sign-In: check the OAuth client and app signing configuration.'
          : status === 409
          ? l.conflict
          : status === 401
          ? l.invalid
          : status === 429
          ? '429 · ' + t.profileCreateError
          : e instanceof Error && e.message === 'configuration'
          ? 'Google / API configuration missing'
          : t.profileCreateError,
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const chooseSim = async () => {
    try {
      const phone = await NativeModules.PhoneNumberHint.selectNumber();
      if (phone) setValues(v => ({ ...v, phone }));
    } catch {
      setError(t.profileHintUnavailable);
    }
  };
  const ink = { color: colors.text };
  const button = (title: string, fn: () => void, primary = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy}
      accessibilityLabel={title}
      onPress={fn}
      style={({ pressed }) => [
        s.button,
        {
          backgroundColor: primary ? '#086247' : colors.softGreen,
          opacity: pressed || busy ? 0.65 : 1,
        },
      ]}
    >
      <Text style={[s.label, primary ? s.white : ink]}>{title}</Text>
    </Pressable>
  );
  const field = (key: string, label: string, secret = false) => (
    <View style={s.group}>
      <Text style={[s.caption, ink]}>{label}</Text>
      <View style={[s.input, { borderColor: colors.muted }]}>
        <TextInput
          accessibilityLabel={label}
          editable={!busy}
          value={values[key] || ''}
          onChangeText={v => {
            setValues(prev => ({ ...prev, [key]: v }));
            setError('');
          }}
          style={[
            s.text,
            ink,
            isRtlLanguage(language) ? s.alignRight : s.alignLeft,
          ]}
          secureTextEntry={secret && !shown[key]}
          autoCorrect={false}
          autoCapitalize="none"
          maxLength={secret ? 12 : key === 'phone' ? 18 : 80}
          keyboardType={
            secret ? 'number-pad' : key === 'phone' ? 'phone-pad' : 'default'
          }
          placeholder={key === 'phone' ? '+91' : undefined}
          placeholderTextColor={colors.muted}
        />
        {secret && (
          <Pressable
            hitSlop={8}
            onPress={() => setShown(prev => ({ ...prev, [key]: !prev[key] }))}
          >
            <Text style={[s.caption, ink]}>{shown[key] ? l.hide : l.show}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          style={[
            s.panel,
            {
              backgroundColor: colors.surface,
            },
            isRtlLanguage(language) ? s.rtl : s.ltr,
          ]}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.form}
          >
            <Text style={[s.title, ink]}>{titles[screen]}</Text>
            {useMockAuth && (
              <Text style={{ color: colors.muted }}>
                {useDemoGoogle ? 'Demo Google account' : 'Google Sign-In'} ·
                Local test data only · Use a test PIN
              </Text>
            )}
            {backup ? (
              <>
                <Text style={ink}>{l.save}</Text>
                <Text selectable style={[s.title, ink]}>
                  {backup}
                </Text>
              </>
            ) : screen === 'OPTIONS' ? (
              <>
                <Text style={ink}>
                  {[user?.username, user?.email, user?.mobileNumber]
                    .filter(Boolean)
                    .join('\n')}
                </Text>
                {user?.hasGoogle ? (
                  <Text style={ink}>✓ Google</Text>
                ) : (
                  button(titles.LINK_GOOGLE, () => go('LINK_GOOGLE'))
                )}
                {user?.hasPin ? (
                  <>
                    {button(l.change, () => go('CHANGE_PIN'))}
                    {button(l.code, () => go('RECOVERY'))}
                  </>
                ) : (
                  button(titles.LINK_MOBILE, () => go('LINK_MOBILE'))
                )}
              </>
            ) : (
              <>
                {screen === 'LOGIN' && button(l.google, () => send('GOOGLE'))}
                {(screen === 'REGISTER' || screen === 'LINK_MOBILE') && (
                  <Text style={{ color: colors.muted }}>{l.notice}</Text>
                )}
                {screen === 'REGISTER' && field('name', t.profileUsername)}
                {needsPhone && field('phone', t.profileMobile)}
                {needsPhone &&
                  Platform.OS === 'android' &&
                  !!NativeModules.PhoneNumberHint &&
                  button(t.profileUseSim, chooseSim)}
                {screen === 'RESET' && field('code', l.code)}
                {needsCurrent && field('current', l.current, true)}
                {(newPin || screen === 'LOGIN') &&
                  field('pin', newPin ? 'PIN (8–12)' : 'PIN', true)}
                {newPin && field('confirm', l.confirm, true)}
                {!!error && (
                  <Text
                    accessibilityRole="alert"
                    style={mode === 'dark' ? s.darkError : s.lightError}
                  >
                    {error}
                  </Text>
                )}
                {busy ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  button(titles[screen], () => send(screen), true)
                )}
                {screen === 'LOGIN' && (
                  <>
                    {button(l.forgot, () => go('RESET'))}
                    {button(t.profileSubmit, () => go('REGISTER'))}
                  </>
                )}
                {screen === 'RESET' &&
                  button(l.google, () => go('RESET_GOOGLE'))}
                {screen !== 'LOGIN' &&
                  button(user ? t.profile : l.login, () =>
                    go(user ? 'OPTIONS' : 'LOGIN'),
                  )}
              </>
            )}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={close}
              style={s.button}
            >
              <Text style={[s.label, ink]}>
                {backup ? 'OK' : t.profileCancel}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const s = StyleSheet.create({
  alignLeft: { textAlign: 'left' },
  alignRight: { textAlign: 'right' },
  rtl: { direction: 'rtl' },
  ltr: { direction: 'ltr' },
  darkError: { color: '#FFA8A8' },
  lightError: { color: '#A52626' },
  entry: { marginVertical: 10 },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#00190F99',
    padding: 18,
  },
  panel: {
    width: '100%',
    maxWidth: 450,
    maxHeight: '92%',
    borderRadius: 24,
    overflow: 'hidden',
  },
  form: { padding: 22, gap: 13 },
  title: { fontSize: 24, fontWeight: '700' },
  group: { gap: 6 },
  caption: { fontWeight: '600', fontSize: 14 },
  text: { flex: 1, fontSize: 17, paddingVertical: 12 },
  input: {
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 48,
  },
  button: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 13,
  },
  label: { fontWeight: '700', fontSize: 15, textAlign: 'center' },
  white: { color: '#FFF' },
});
