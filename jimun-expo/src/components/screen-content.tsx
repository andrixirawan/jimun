import type { PropsWithChildren } from 'react';
import { useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/hooks/use-theme';

export function ScreenContent({ children, standalone = false, onRefresh }: PropsWithChildren<{
  standalone?: boolean;
  onRefresh?: () => Promise<unknown>;
}>) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);

  async function refresh() {
    if (!onRefresh || inFlight.current) return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      inFlight.current = false;
      setRefreshing(false);
    }
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      className="flex-1 bg-canvas"
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled"
      alwaysBounceVertical={Boolean(onRefresh)}
      contentContainerClassName="grow items-center px-5 pt-6 pb-8"
      contentContainerStyle={standalone ? { paddingBottom: insets.bottom + 24 } : undefined}
      refreshControl={onRefresh && (
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          tintColor={theme.accent}
          colors={[theme.accent]}
          progressBackgroundColor={theme.surface}
        />
      )}
    >
      <View className="w-full max-w-[560px] flex-1 gap-5">{children}</View>
    </ScrollView>
  );
}
