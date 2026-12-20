import React from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useAppTheme, RADIUS } from '../theme';
const SERIF = Platform.OS === 'ios' ? 'Georgia' : 'serif';
export function Screen({ children }: { children: React.ReactNode }) {
  const { colors } = useAppTheme();
  return (
    <SafeAreaView style={[s.screen, { backgroundColor: colors.background }]}>
      <View style={s.screenContent}>{children}</View>
    </SafeAreaView>
  );
}
export function SectionTitle({ title }: { title: string }) {
  const { colors, mode } = useAppTheme();
  return (
    <Text
      style={[
        s.section,
        { color: mode === 'light' ? '#084B31' : colors.text },
        mode === 'light' && s.sectionSerif,
      ]}
    >
      {title}
    </Text>
  );
}
export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, mode } = useAppTheme();
  return (
    <View
      style={[
        s.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        mode === 'light' && s.cardLightShadow,
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Button({
  title,
  onPress,
  outline = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  outline?: boolean;
  disabled?: boolean;
}) {
  const { colors, mode } = useAppTheme();
  const light = mode === 'light';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={[
        s.button,
        disabled && { opacity: 0.55 },
        { backgroundColor: outline ? colors.surface : colors.filled },
        outline
          ? { borderWidth: 1, borderColor: colors.border }
          : light && { borderWidth: 1, borderColor: '#C8AE63' },
      ]}
    >
      <Text
        style={[
          s.buttonText,
          { color: outline ? colors.primary : colors.onFilled },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Pill({
  label,
  verified = true,
}: {
  label: string;
  verified?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        s.pill,
        { backgroundColor: verified ? colors.softGreen : colors.softWarning },
      ]}
    >
      <Text
        style={{
          fontSize: 10,
          fontWeight: '700',
          color: verified ? colors.primary : colors.warning,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
export function Empty({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[s.empty, { backgroundColor: colors.surface }]}>
      <Text style={[s.emptyTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[s.muted, { color: colors.muted }]}>{description}</Text>
    </View>
  );
}
export function Loader() {
  const { colors } = useAppTheme();
  return (
    <View style={s.center}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}
const s = StyleSheet.create({
  screen: { flex: 1 },
  screenContent: { flex: 1, paddingHorizontal: 16 },
  section: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 23,
    marginBottom: 12,
  },
  sectionSerif: {
    fontFamily: SERIF,
    fontSize: 18,
    fontWeight: '700',
  },
  card: {
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
  },
  cardLightShadow: {
    shadowColor: '#8B7344',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 1,
  },
  button: {
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonText: { fontWeight: '800' },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 99,
    alignSelf: 'flex-start',
  },
  empty: {
    padding: 24,
    alignItems: 'center',
    borderRadius: 18,
    marginTop: 12,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  muted: {
    fontSize: 12,
    marginTop: 6,
    textAlign: 'center',
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
