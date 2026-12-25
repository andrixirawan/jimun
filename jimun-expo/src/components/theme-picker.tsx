import { BottomSheet, RNHostView } from '@expo/ui';
import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { useUniwind } from 'uniwind';

import { AppIcon } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import { appearances, setAppearance } from '@/lib/appearance';

const icons = { system: 'computer-line', light: 'sun-line', dark: 'moon-line' } as const;

export function ThemePicker({ open, onClose }: { open: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const appearance = useUniwind();
  const [saveFailed, setSaveFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const selected = appearance.hasAdaptiveThemes ? 'system' : appearance.theme;

  return (
    <BottomSheet
      isPresented={open}
      onDismiss={onClose}
      containerColor={theme.surface}
      contentPadding={{ top: 12, right: 16, bottom: 24, left: 16 }}
    >
      <RNHostView matchContents>
        <View className="gap-3 self-center" style={{ width: Math.min(width - 32, 480) }}>
          <Text accessibilityRole="header" className="px-1 type-heading text-ink">Tema</Text>
          <View className="overflow-hidden rounded-2xl bg-canvas">
            {appearances.map(({ value, label }) => {
              const active = value === selected;

              return (
                <TapTarget
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active, busy: active && saving, disabled: saving }}
                  disabled={saving}
                  className={`min-h-14 flex-row items-center gap-3.5 px-4 py-3 active:bg-selection ${active ? 'bg-selection' : ''}`}
                  onPress={async () => {
                    setSaveFailed(false);
                    setSaving(true);
                    try {
                      await setAppearance(value);
                      onClose();
                    } catch {
                      setSaveFailed(true);
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <AppIcon name={icons[value]} size={22} color={active ? theme.accent : theme.textSecondary} />
                  <Text className={`flex-1 type-label ${active ? 'text-accent' : 'text-ink'}`}>{label}</Text>
                  {active && (saving ? <Skeleton className="size-5 rounded-full" /> : <AppIcon name="check-line" size={20} color={theme.accent} />)}
                </TapTarget>
              );
            })}
          </View>
          {saveFailed && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="type-detail text-danger">
              Tema belum bisa disimpan.
            </Text>
          )}
        </View>
      </RNHostView>
    </BottomSheet>
  );
}
