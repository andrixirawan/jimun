import type { ComponentPropsWithRef } from 'react';
import { Text, TextInput, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { useTheme } from '@/hooks/use-theme';

export function FormField({ label, icon, error, ...input }: ComponentPropsWithRef<typeof TextInput> & {
  label: string;
  icon: AppIconName;
  error?: string;
}) {
  const theme = useTheme();

  return (
    <View className="gap-1.5">
      <Text className="type-label text-ink">{label}</Text>
      <View className={`min-h-13 flex-row items-center gap-3 rounded-[14px] border bg-surface px-3.5 ${error ? 'border-danger' : 'border-line focus-within:border-accent'}`}>
        <AppIcon name={icon} size={19} color={error ? theme.errorText : theme.textSecondary} />
        <TextInput
          {...input}
          accessibilityLabel={label}
          placeholderTextColorClassName="accent-muted"
          selectionColorClassName="accent-accent"
          className="min-h-13 flex-1 py-3 type-body text-ink"
        />
      </View>
      {error && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="px-0.5 type-detail text-danger">
          {error}
        </Text>
      )}
    </View>
  );
}
