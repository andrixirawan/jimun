import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';

export function ScreenContent({ children, standalone = false }: PropsWithChildren<{ standalone?: boolean }>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView
      style={{ backgroundColor: theme.background }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.scroll, standalone && { paddingBottom: insets.bottom + 24 }]}
    >
      <View style={styles.content}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 32 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', gap: 24 },
});
