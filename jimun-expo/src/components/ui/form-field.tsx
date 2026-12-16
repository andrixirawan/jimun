import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentPropsWithRef } from 'react';
import { Text, TextInput, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export function FormField({ label, icon, error, ...input }: ComponentPropsWithRef<typeof TextInput> & {
  label: string;
  icon: SymbolViewProps['name'];
  error?: string;
}) {
  const theme = useTheme();

  return (
    <View className="gap-1.5">
      <Text className="text-sm font-semibold text-ink">{label}</Text>
      <View className={`min-h-13 flex-row items-center gap-3 rounded-[14px] border bg-surface px-3.5 ${error ? 'border-danger' : 'border-line focus-within:border-accent'}`}>
        <SymbolView name={icon} size={19} tintColor={error ? theme.errorText : theme.textSecondary} />
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColorClassName="accent-muted"
          selectionColorClassName="accent-accent"
          className="min-h-13 flex-1 py-3 text-base text-ink"
        />
      </View>
      {error && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="px-0.5 text-sm leading-5 text-danger">
          {error}
        </Text>
      )}
    </View>
  );
}
