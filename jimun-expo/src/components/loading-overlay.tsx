import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function LoadingOverlay({ label, startup = false }: { label: string; startup?: boolean }) {
  const theme = useTheme();

  return (
    <View
      accessibilityViewIsModal
      onStartShouldSetResponder={() => true}
      style={[styles.overlay, { backgroundColor: startup ? Brand.mist : '#170C2C88' }]}
    >
      <View style={[styles.content, !startup && { backgroundColor: theme.surface }]}>
        {startup && <BrandMark size={108} />}
        <ActivityIndicator color={startup ? Brand.violet : theme.accent} />
        <ThemedText accessibilityRole="progressbar" accessibilityLiveRegion="polite" type="smallBold" style={startup && styles.startupLabel}>
          {label}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 10, alignItems: 'center', justifyContent: 'center', padding: 24 },
  content: { alignItems: 'center', gap: 14, borderRadius: 16, paddingHorizontal: 26, paddingVertical: 20 },
  startupLabel: { color: Brand.ink },
});
