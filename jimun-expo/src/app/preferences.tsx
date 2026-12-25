import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useUniwind } from 'uniwind';

import { ScreenContent } from '@/components/screen-content';
import { SettingsRow } from '@/components/settings-row';
import { ThemePicker } from '@/components/theme-picker';
import { appearances } from '@/lib/appearance';

export default function PreferencesScreen() {
  const appearance = useUniwind();
  const [open, setOpen] = useState(false);
  const selected = appearance.hasAdaptiveThemes ? 'system' : appearance.theme;

  return (
    <>
      <ScreenContent standalone>
        <View className="overflow-hidden rounded-2xl border border-line bg-surface">
          <SettingsRow
            label="Tema aplikasi"
            detail={appearances.find(({ value }) => value === selected)?.label}
            icon="sun-line"
            onPress={() => setOpen(true)}
          />
          <SettingsRow label="Lokasi absensi" icon="map-pin-2-line" divider onPress={() => router.push('/attendance-settings')} />
        </View>
      </ScreenContent>
      <ThemePicker open={open} onClose={() => setOpen(false)} />
    </>
  );
}
