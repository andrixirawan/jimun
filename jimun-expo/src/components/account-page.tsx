import { Image } from 'expo-image';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function AccountPage({ title, description, children }: PropsWithChildren<{ title: string; description?: string }>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.background }} behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 22, paddingBottom: insets.bottom + 28 }]}
      >
        <View style={styles.shell}>
          <View style={styles.brand}>
            <BrandMark size={48} />
            <ThemedText type="smallBold" style={styles.wordmark}>JIMUN</ThemedText>
          </View>
          <View style={styles.intro}>
            <ThemedText accessibilityRole="header" style={styles.title}>{title}</ThemedText>
            {description && <ThemedText themeColor="textSecondary" style={styles.description}>{description}</ThemedText>}
          </View>
          <View style={styles.actions}>{children}</View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type AccountButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: 'primary' | 'secondary' | 'google' | 'text';
  icon?: SymbolViewProps['name'];
};

export function AccountButton({ label, onPress, disabled, busy, variant = 'secondary', icon }: AccountButtonProps) {
  const theme = useTheme();
  const google = variant === 'google';
  const primary = variant === 'primary';
  const text = variant === 'text';
  const foreground = primary ? theme.onAccent : google ? '#1F1F1F' : text ? theme.accent : theme.text;
  const background = primary ? theme.accent : google ? '#FFFFFF' : theme.surface;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        !text && { backgroundColor: background, borderColor: google ? '#747775' : primary ? background : theme.outline },
        text && styles.textButton,
        { opacity: disabled || busy ? 0.64 : pressed ? 0.78 : 1 },
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={foreground} /> : google ? (
        <Image accessible={false} source={require('../../assets/images/google-g.png')} style={styles.googleMark} contentFit="contain" />
      ) : icon && <SymbolView name={icon} size={18} tintColor={foreground} />}
      <Text style={[styles.buttonLabel, { color: foreground }]}>{label}</Text>
    </Pressable>
  );
}

export function AccountError({ message }: { message: string }) {
  const theme = useTheme();

  return (
    <View style={[styles.notice, { backgroundColor: theme.errorSurface }]}>
      <ThemedText
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        selectable
        type="small"
        style={{ color: theme.errorText }}
      >
        {message}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28 },
  shell: { alignSelf: 'center', gap: 32, maxWidth: 430, width: '100%' },
  brand: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 12 },
  wordmark: { fontSize: 19, letterSpacing: 2.5, fontWeight: '800' },
  intro: { gap: 12 },
  title: { fontSize: 46, lineHeight: 53, fontWeight: '800', letterSpacing: -1.8 },
  description: { fontSize: 16, lineHeight: 24, maxWidth: 320 },
  actions: { gap: 12 },
  button: { minHeight: 52, borderWidth: 1, borderRadius: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  textButton: { borderWidth: 0 },
  buttonLabel: { fontSize: 15, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  googleMark: { width: 18, height: 18 },
  notice: { padding: 12, borderRadius: 12 },
});
