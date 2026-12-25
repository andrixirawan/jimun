import { Text, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';

export function SettingsRow({ label, detail, icon, onPress, disabled, busy, danger, divider }: {
  label: string;
  detail?: string;
  icon: AppIconName;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  danger?: boolean;
  divider?: boolean;
}) {
  const theme = useTheme();

  return (
    <TapTarget
      accessibilityState={{ disabled: Boolean(disabled || busy), busy }}
      disabled={disabled || busy}
      onPress={onPress}
      className={`min-h-13 flex-row items-center gap-3.5 bg-surface px-4 py-2.5 active:bg-selection disabled:opacity-55 ${divider ? 'border-t border-line' : ''}`}
    >
      <AppIcon name={icon} size={21} color={danger ? theme.errorText : theme.accent} />
      <View className="flex-1 gap-0.5">
        <Text className={`type-label ${danger ? 'text-danger' : 'text-ink'}`}>{label}</Text>
        {busy ? <Skeleton className="my-1 h-3 w-3/4" /> : detail && <Text className="type-detail text-muted">{detail}</Text>}
      </View>
      {!danger && (
        <AppIcon name="arrow-right-s-line" size={17} color={theme.textSecondary} />
      )}
    </TapTarget>
  );
}
