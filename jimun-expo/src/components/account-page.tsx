import { Image } from 'expo-image';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
          <View accessibilityLabel="JIMUN" style={styles.brand}>
            <View style={styles.mark}>
              <Text importantForAccessibility="no" style={styles.monogram}>J</Text>
            </View>
            <ThemedText type="smallBold" style={styles.wordmark}>JIMUN</ThemedText>
          </View>
          <View style={styles.hero}>
            <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={styles.ornament}>
              <View style={[styles.orbit, styles.outerOrbit]} />
              <View style={[styles.orbit, styles.innerOrbit]} />
              <View style={styles.dot} />
            </View>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {description && <Text style={styles.description}>{description}</Text>}
          </View>
          <View style={[styles.panel, { backgroundColor: theme.surface, borderColor: theme.outline }]}>
            {children}
          </View>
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
  const foreground = primary ? '#17261E' : google ? '#1F1F1F' : text ? theme.accent : theme.text;
  const background = primary ? '#D6F589' : google ? '#FFFFFF' : theme.surface;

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
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20 },
  shell: { alignSelf: 'center', gap: 16, maxWidth: 460, width: '100%' },
  brand: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 10, paddingStart: 4, paddingBottom: 2 },
  mark: { width: 34, height: 34, borderRadius: 11, backgroundColor: '#D6F589', alignItems: 'center', justifyContent: 'center' },
  monogram: { fontSize: 22, fontWeight: '900', color: '#17261E', includeFontPadding: false },
  wordmark: { fontSize: 17, letterSpacing: 2.5 },
  hero: { borderRadius: 30, borderCurve: 'continuous', backgroundColor: '#1A3027', padding: 26, minHeight: 185, overflow: 'hidden', justifyContent: 'flex-end', gap: 10 },
  ornament: { position: 'absolute', right: -14, top: -22, width: 155, height: 135 },
  orbit: { position: 'absolute', borderRadius: 80, borderWidth: 1, borderColor: '#618273' },
  outerOrbit: { right: 2, top: 2, width: 138, height: 138 },
  innerOrbit: { right: 26, top: 26, width: 90, height: 90 },
  dot: { position: 'absolute', right: 71, top: 69, width: 12, height: 12, borderRadius: 6, backgroundColor: '#D6F589' },
  title: { fontSize: 38, fontWeight: '700', letterSpacing: -1.4, color: '#F8FAF1' },
  description: { fontSize: 15, lineHeight: 22, color: '#D0E0D5', maxWidth: 310 },
  panel: { borderWidth: 1, borderRadius: 26, borderCurve: 'continuous', padding: 20, gap: 12 },
  button: { minHeight: 48, borderWidth: 1, borderRadius: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  textButton: { borderWidth: 0 },
  buttonLabel: { fontSize: 15, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  googleMark: { width: 18, height: 18 },
  notice: { padding: 12, borderRadius: 12 },
});
