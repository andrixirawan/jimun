import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { BlankScreen } from '@/components/blank-screen';
import { AppIcon } from '@/components/ui/app-icon';
import { TapTarget } from '@/components/ui/tap-target';
import { appTabs, notificationIcon, settingsIcon } from '@/constants/navigation';
import { useTheme } from '@/hooks/use-theme';

const shortcuts = [
  ...appTabs.slice(1),
  { href: '/notifications', title: 'Notifikasi', icon: notificationIcon },
  { href: '/sudoku', title: 'Sudoku', icon: 'grid-line' },
  { href: '/multiplication', title: 'Perkalian', icon: 'calculator-line' },
  { href: '/attendance-settings', title: 'Lokasi absen', icon: 'map-pin-2-line' },
  { href: '/preferences', title: 'Pengaturan', icon: settingsIcon },
] as const;

export default function HomeScreen() {
  const theme = useTheme();

  return (
    <BlankScreen>
      <View className="flex-row flex-wrap gap-y-4">
        {shortcuts.map(({ href, title, icon }) => (
          <TapTarget
            key={href}
            accessibilityLabel={title}
            onPress={() => router.navigate(href)}
            className="w-1/4 items-center gap-2 rounded-xl px-0.5 py-2 active:bg-selection"
          >
            <View className="size-12 items-center justify-center rounded-2xl border border-line bg-surface">
              <AppIcon name={icon} color={theme.accent} size={24} />
            </View>
            <Text className="text-center type-caption text-ink">{title}</Text>
          </TapTarget>
        ))}
      </View>
    </BlankScreen>
  );
}
