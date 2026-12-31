import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Mail,
  ShieldCheck,
  Trash2,
  ChevronRight,
  ChevronLeft,
  ExternalLink,
  type LucideIcon,
} from 'lucide-react-native';
import { Button, Card, Screen } from '../components/ui';
import { PRIVACY_POLICY_URL, openPrivacyPage } from '../config/privacy';
import { isRtlLanguage } from '../i18n/languages';
import { STRINGS } from '../i18n/translations';
import type { RootStackParamList } from '../navigation/types';
import { useApp } from '../store/AppContext';
import { useAppTheme } from '../theme';
import { AppText as Text } from '../typography';

const supportEmail = 'salahlinksupport@gmail.com';

export function SettingsScreen({
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'Settings'>) {
  const { settings, registration } = useApp();
  const { colors } = useAppTheme();
  const t = STRINGS[settings.language];
  const rtl = isRtlLanguage(settings.language);
  const Chevron = rtl ? ChevronLeft : ChevronRight;

  function row(
    label: string,
    Icon: LucideIcon,
    onPress: () => void,
    destructive = false,
  ) {
    const color = destructive ? colors.danger : colors.primary;
    const EndIcon = Icon === ShieldCheck ? ExternalLink : Chevron;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={destructive && registration.isDeleting}
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Card style={[styles.row, rtl && styles.reverse]}>
          <Icon size={22} color={color} />
          <Text
            style={[
              styles.label,
              {
                color: destructive ? color : colors.text,
                textAlign: rtl ? 'right' : 'left',
              },
            ]}
          >
            {label}
          </Text>
          {destructive && registration.isDeleting ? (
            <ActivityIndicator color={color} />
          ) : (
            <EndIcon size={18} color={colors.muted} />
          )}
        </Card>
      </Pressable>
    );
  }

  function confirmDeletion() {
    const userId = registration.user?.id;
    if (!userId || registration.isDeleting) return;
    Alert.alert(t.deleteAccountTitle, t.deleteAccountBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.deleteAccount,
        style: 'destructive',
        onPress: async () => {
          try {
            await registration.deleteAccount(userId);
            Alert.alert(t.accountDeleted);
          } catch {
            Alert.alert(t.deleteAccount, t.deletionFailed);
          }
        },
      },
    ]);
  }
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {row(t.privacyPolicy, ShieldCheck, () =>
          openPrivacyPage(PRIVACY_POLICY_URL, t.privacyPolicy),
        )}
        {row(t.contactUs, Mail, () => navigation.navigate('ContactUs'))}
        {registration.status === 'ready' &&
          registration.user &&
          row(t.deleteAccount, Trash2, confirmDeletion, true)}
      </ScrollView>
    </Screen>
  );
}

export function ContactUsScreen() {
  const { settings } = useApp();
  const { colors } = useAppTheme();
  const t = STRINGS[settings.language];
  async function sendEmail() {
    try {
      await Linking.openURL('mailto:' + supportEmail);
    } catch {
      Alert.alert(t.contactUs, t.contactDescription + '\n' + supportEmail);
    }
  }
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.contact}>
          <View style={[styles.icon, { backgroundColor: colors.softGreen }]}>
            <Mail size={30} color={colors.primary} />
          </View>
          <Text style={[styles.description, { color: colors.text }]}>
            {t.contactDescription}
          </Text>
          <Text selectable style={[styles.email, { color: colors.primary }]}>
            {supportEmail}
          </Text>
          <Button title={t.sendEmail} onPress={sendEmail} />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 16, gap: 12 },
  pressed: { opacity: 0.65 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
  reverse: { flexDirection: 'row-reverse' },
  label: { flex: 1, fontSize: 18 },
  contact: { padding: 22, gap: 18 },
  icon: { alignSelf: 'center', borderRadius: 32, padding: 16 },
  description: { textAlign: 'center', fontSize: 19, lineHeight: 26 },
  email: { textAlign: 'center', fontSize: 17, writingDirection: 'ltr' },
});
