import { PlatformPressable } from 'expo-router/react-navigation';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

export function TapTarget({ onPress, ...props }: ComponentProps<typeof Pressable>) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={onPress && ((event) => {
        tapFeedback();
        onPress(event);
      })}
    />
  );
}

export function TabButton({ onPress, ...props }: ComponentProps<typeof PlatformPressable>) {
  return (
    <PlatformPressable
      {...props}
      onPress={onPress && ((event) => {
        if (!props.accessibilityState?.selected) tapFeedback();
        onPress(event);
      })}
    />
  );
}

export function IconButton({ label, icon, onPress }: { label: string; icon: SymbolViewProps['name']; onPress: () => void }) {
  const theme = useTheme();

  return (
    <TapTarget
      accessibilityLabel={label}
      className="size-11 items-center justify-center rounded-full active:bg-selection"
      onPress={onPress}
    >
      <View pointerEvents="none">
        <SymbolView name={icon} tintColor={theme.text} size={23} />
      </View>
    </TapTarget>
  );
}
