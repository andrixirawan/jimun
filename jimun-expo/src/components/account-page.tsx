import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { PropsWithChildren } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { IconButton, TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';

export function AccountPage({ title, description, onBack, children }: PropsWithChildren<{
  title: string;
  description?: string;
  onBack?: () => void;
}>) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView className="flex-1 bg-surface" behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="absolute -top-32 -right-36 h-80 w-[530px] -rotate-12 rounded-[160px] bg-selection opacity-55"
      />
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="grow items-center px-6"
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 28 }}
      >
        <View className="w-full max-w-[420px] flex-1 justify-center gap-7">
          {onBack && (
            <View className="absolute top-0 left-0 z-10">
              <IconButton label="Kembali" icon={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }} onPress={onBack} />
            </View>
          )}
          <View className="items-center pt-13 pb-2">
            <BrandMark size={80} />
          </View>
          <View className="gap-2">
            <Text accessibilityRole="header" className="text-[34px] leading-10 font-bold tracking-tight text-ink">{title}</Text>
            {description && <Text className="text-base leading-6 text-muted">{description}</Text>}
          </View>
          <View className="gap-3">{children}</View>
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
  const primary = variant === 'primary';
  const text = variant === 'text';
  const foreground = primary ? '#ffffff' : text ? theme.accent : theme.text;

  return (
    <TapTarget
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: Boolean(disabled || busy) }}
      disabled={disabled || busy}
      onPress={onPress}
      className={`min-h-12 flex-row items-center justify-center gap-2.5 overflow-hidden rounded-[14px] px-4 py-3 active:opacity-80 disabled:opacity-55 ${primary || text ? '' : 'border border-line bg-surface'}`}
    >
      {primary && <LinearGradient colors={theme.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
      {busy ? <ActivityIndicator size="small" color={foreground} /> : variant === 'google' ? (
        <Image accessible={false} source={require('../../assets/images/google-g.png')} style={{ width: 19, height: 19 }} contentFit="contain" />
      ) : icon && <SymbolView name={icon} size={19} tintColor={foreground} />}
      <Text className={`shrink text-center text-[15px] font-semibold ${primary ? 'text-white' : text ? 'text-accent' : 'text-ink'}`}>{label}</Text>
    </TapTarget>
  );
}

export function AccountError({ message }: { message: string }) {
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="overflow-hidden rounded-xl bg-danger-bg px-3 py-2 text-sm leading-5 text-danger">
      {message}
    </Text>
  );
}
