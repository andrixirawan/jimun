import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export function SettingsRow({ label, detail, icon, onPress, disabled, danger }: {
  label: string;
  detail?: string;
  icon: SymbolViewProps['name'];
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: theme.outline },
        pressed && { backgroundColor: theme.backgroundElement },
      ]}
    >
      <SymbolView name={icon} size={21} tintColor={danger ? theme.errorText : theme.accent} />
      <View style={styles.label}>
        <ThemedText themeColor={danger ? 'errorText' : 'text'} style={styles.title}>{label}</ThemedText>
        {detail && <ThemedText type="small" themeColor="textSecondary">{detail}</ThemedText>}
      </View>
      {!danger && <SymbolView name={{ ios: 'chevron.forward', android: 'chevron_right', web: 'chevron_right' }} size={19} tintColor={theme.textSecondary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, paddingHorizontal: 4, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 15 },
  label: { flex: 1 },
  title: { fontWeight: '600' },
});
