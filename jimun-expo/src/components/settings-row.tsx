import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Text, View } from 'react-native';

import { TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';

export function SettingsRow({ label, detail, icon, onPress, disabled, danger, divider }: {
  label: string;
  detail?: string;
  icon: SymbolViewProps['name'];
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
  divider?: boolean;
}) {
  const theme = useTheme();

  return (
    <TapTarget
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-13 flex-row items-center gap-3.5 bg-surface px-4 py-2.5 active:bg-selection disabled:opacity-55 ${divider ? 'border-t border-line' : ''}`}
    >
      <SymbolView name={icon} size={21} tintColor={danger ? theme.errorText : theme.accent} />
      <View className="flex-1 gap-0.5">
        <Text className={`text-[15px] font-semibold ${danger ? 'text-danger' : 'text-ink'}`}>{label}</Text>
        {detail && <Text className="text-sm leading-5 text-muted">{detail}</Text>}
      </View>
      {!danger && (
        <SymbolView name={{ ios: 'chevron.forward', android: 'chevron_right', web: 'chevron_right' }} size={17} tintColor={theme.textSecondary} />
      )}
    </TapTarget>
  );
}
