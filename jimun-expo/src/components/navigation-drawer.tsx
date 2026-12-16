import { router, usePathname, type Href } from 'expo-router';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand-mark';
import { IconButton, TapTarget } from '@/components/ui/tap-target';
import { appTabs, notificationIcon, settingsIcon } from '@/constants/navigation';
import { useCurrentUser } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';

export function NavigationDrawer({ navigation }: DrawerContentComponentProps) {
  const { data: user } = useCurrentUser();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const theme = useTheme();

  function item(href: Href, title: string, icon: SymbolViewProps['name']) {
    const selected = pathname === href;
    return (
      <TapTarget
        key={String(href)}
        accessibilityState={{ selected }}
        className={`min-h-12 flex-row items-center gap-3 rounded-xl px-3 py-2 active:bg-selection ${selected ? 'bg-selection' : ''}`}
        onPress={() => {
          navigation.closeDrawer();
          if (!selected) router.navigate(href);
        }}
      >
        <SymbolView name={icon} size={22} tintColor={selected ? theme.accent : theme.textSecondary} />
        <Text className={`flex-1 text-[15px] font-semibold ${selected ? 'text-accent' : 'text-ink'}`}>{title}</Text>
      </TapTarget>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-surface"
      contentInsetAdjustmentBehavior="never"
      contentContainerClassName="gap-5 px-4"
      contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16 }}
    >
      <View className="flex-row items-center gap-3 px-1 pb-1">
        <BrandMark size={46} />
        <View className="flex-1">
          <Text className="text-base font-bold text-ink">JIMUN</Text>
          {user && <Text numberOfLines={1} className="text-sm text-muted">{user.name}</Text>}
        </View>
        <IconButton label="Tutup menu" icon={{ ios: 'xmark', android: 'close', web: 'close' }} onPress={navigation.closeDrawer} />
      </View>
      <View className="gap-1">
        {appTabs.map(({ href, title, icon }) => item(href, title, icon))}
      </View>
      <View className="gap-1 border-t border-line pt-3">
        {item('/notifications', 'Notifikasi', notificationIcon)}
        {item('/preferences', 'Pengaturan', settingsIcon)}
      </View>
    </ScrollView>
  );
}
