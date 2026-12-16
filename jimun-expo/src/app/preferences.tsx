import { BottomSheet, Button, Column, Text as NativeText } from '@expo/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { useUniwind } from 'uniwind';

import { AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { SettingsRow } from '@/components/settings-row';
import { useTheme } from '@/hooks/use-theme';
import { appearances, setAppearance } from '@/lib/appearance';
import { tapFeedback } from '@/lib/haptics';

export default function PreferencesScreen() {
  const theme = useTheme();
  const appearance = useUniwind();
  const [open, setOpen] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const selected = appearance.hasAdaptiveThemes ? 'system' : appearance.theme;

  return (
    <>
      <ScreenContent standalone>
        <View className="overflow-hidden rounded-2xl border border-line bg-surface">
          <SettingsRow
            label="Tema aplikasi"
            detail={appearances.find(({ value }) => value === selected)?.label}
            icon={{ ios: 'circle.lefthalf.filled', android: 'contrast', web: 'contrast' }}
            onPress={() => setOpen(true)}
          />
        </View>
        {saveFailed && <AccountError message="Tema sudah diterapkan. Preferensi belum bisa disimpan di perangkat." />}
      </ScreenContent>
      <BottomSheet isPresented={open} onDismiss={() => setOpen(false)} containerColor={theme.surface}>
        <Column spacing={10}>
          <NativeText textStyle={{ color: theme.text, fontSize: 18, fontWeight: 'bold' }}>Tema aplikasi</NativeText>
          {appearances.map(({ value, label }) => (
            <Button
              key={value}
              variant={value === selected ? 'outlined' : 'text'}
              label={value === selected ? `${label} (aktif)` : label}
              onPress={() => {
                tapFeedback();
                setSaveFailed(false);
                void setAppearance(value).catch(() => setSaveFailed(true));
                setOpen(false);
              }}
            />
          ))}
        </Column>
      </BottomSheet>
    </>
  );
}
