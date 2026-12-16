import { PlatformPressable } from 'expo-router/react-navigation';
import { useState, type ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { useTheme } from '@/hooks/use-theme';
import { tapFeedback } from '@/lib/haptics';

export function TapTarget({ onPressIn, onLongPress, ...props }: ComponentProps<typeof Pressable>) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPressIn={(event) => {
        tapFeedback();
        onPressIn?.(event);
      }}
      onLongPress={onLongPress && ((event) => {
        tapFeedback(true);
        onLongPress(event);
      })}
    />
  );
}

function NameIndicator({ label, above = false }: { label: string; above?: boolean }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={`absolute z-10 w-36 items-center ${above ? 'bottom-full pb-1.5' : 'top-full pt-1'}`}
    >
      <Text numberOfLines={1} className="overflow-hidden rounded-lg bg-ink px-2.5 py-1 type-caption text-surface">
        {label}
      </Text>
    </View>
  );
}

function useNameIndicator() {
  const [held, setHeld] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  return {
    shown: held || hovered || focused,
    onHold: () => setHeld(true),
    onRelease: () => setHeld(false),
    onHoverIn: () => setHovered(true),
    onHoverOut: () => setHovered(false),
    onFocus: () => { if (process.env.EXPO_OS === 'web') setFocused(true); },
    onBlur: () => setFocused(false),
  };
}

export function TabButton({ children, onLongPress, onPressOut, 'aria-label': label, ...props }: ComponentProps<typeof PlatformPressable>) {
  const indicator = useNameIndicator();
  const theme = useTheme();

  return (
    <PlatformPressable
      {...props}
      aria-label={label}
      pressColor={theme.backgroundSelected}
      delayLongPress={400}
      onPressIn={() => tapFeedback()}
      onLongPress={(event) => {
        tapFeedback(true);
        indicator.onHold();
        onLongPress?.(event);
      }}
      onPressOut={(event) => {
        indicator.onRelease();
        onPressOut?.(event);
      }}
      onHoverIn={indicator.onHoverIn}
      onHoverOut={indicator.onHoverOut}
      onFocus={indicator.onFocus}
      onBlur={indicator.onBlur}
    >
      {children}
      {indicator.shown && label && <NameIndicator label={label} above />}
    </PlatformPressable>
  );
}

export function IconButton({ label, icon, onPress }: { label: string; icon: AppIconName; onPress: () => void }) {
  const theme = useTheme();
  const indicator = useNameIndicator();

  return (
    <TapTarget
      accessibilityLabel={label}
      className="z-10 size-12 items-center justify-center rounded-full active:bg-selection"
      hitSlop={4}
      delayLongPress={400}
      onPress={onPress}
      onLongPress={indicator.onHold}
      onPressOut={indicator.onRelease}
      onHoverIn={indicator.onHoverIn}
      onHoverOut={indicator.onHoverOut}
      onFocus={indicator.onFocus}
      onBlur={indicator.onBlur}
    >
      <AppIcon name={icon} color={theme.text} size={23} />
      {indicator.shown && <NameIndicator label={label} />}
    </TapTarget>
  );
}
