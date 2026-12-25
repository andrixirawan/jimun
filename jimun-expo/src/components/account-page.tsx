import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, type PropsWithChildren } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { ThemePicker } from '@/components/theme-picker';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { IconButton, TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';

export function AccountPage({ title, onBack, children }: PropsWithChildren<{
  title: string;
  onBack?: () => void;
}>) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [themeOpen, setThemeOpen] = useState(false);

  return (
    <KeyboardAvoidingView className="flex-1 bg-surface" behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
      <View className="z-10 min-h-12 flex-row items-center justify-between px-3" style={{ marginTop: insets.top }}>
        <View>{onBack && <IconButton label="Kembali" icon="arrow-left-line" onPress={onBack} />}</View>
        <IconButton label="Ubah tema" icon={theme.dark ? 'moon-line' : 'sun-line'} onPress={() => setThemeOpen(true)} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow items-center justify-center px-6 pt-5"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        <View className="w-full max-w-[420px] gap-6">
          <View className="items-center gap-3">
            <BrandMark size={72} />
            <Text accessibilityRole="header" className="text-center type-title text-ink">{title}</Text>
          </View>
          <View className="gap-3">{children}</View>
        </View>
      </ScrollView>
      <ThemePicker open={themeOpen} onClose={() => setThemeOpen(false)} />
    </KeyboardAvoidingView>
  );
}

type AccountButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  variant?: 'primary' | 'secondary' | 'google' | 'text' | 'danger';
  icon?: AppIconName;
};

export function AccountButton({ label, onPress, disabled, busy, variant = 'secondary', icon }: AccountButtonProps) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const text = variant === 'text';
  const danger = variant === 'danger';
  const foreground = primary ? '#ffffff' : text ? theme.accent : danger ? theme.errorText : theme.text;

  return (
    <TapTarget
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: Boolean(disabled || busy) }}
      disabled={disabled || busy}
      onPress={onPress}
      className={`min-h-12 flex-row items-center justify-center gap-2.5 overflow-hidden rounded-[14px] px-4 py-3 active:opacity-80 disabled:opacity-55 ${danger ? 'bg-danger-bg' : primary || text ? '' : 'border border-line bg-surface'}`}
    >
      {primary && <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
      {busy ? <Skeleton className="size-[19px] rounded-full" /> : variant === 'google' ? (
        <Image accessible={false} source={require('../../assets/images/google-g.png')} style={{ width: 19, height: 19 }} contentFit="contain" />
      ) : icon && <AppIcon name={icon} size={19} color={foreground} />}
      <Text className={`shrink text-center type-label ${primary ? 'text-white' : text ? 'text-accent' : danger ? 'text-danger' : 'text-ink'}`}>{label}</Text>
    </TapTarget>
  );
}

export function AccountError({ message }: { message: string }) {
  return (
    <Text selectable accessibilityRole="alert" accessibilityLiveRegion="polite" className="overflow-hidden rounded-xl bg-danger-bg px-3 py-2 type-detail text-danger">
      {message}
    </Text>
  );
}
