import { router, usePathname, type Href } from 'expo-router';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { ProfileAvatar } from '@/components/profile-avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { IconButton, TapTarget } from '@/components/ui/tap-target';
import { appTabs, notificationIcon, settingsIcon } from '@/constants/navigation';
import { useCurrentUser } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';

export function NavigationDrawer({ navigation }: DrawerContentComponentProps) {
  const { data: user, isPending } = useCurrentUser();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const theme = useTheme();

  function item(href: Href, title: string, icon: AppIconName) {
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
        <AppIcon name={icon} size={22} color={selected ? theme.accent : theme.textSecondary} />
        <Text className={`flex-1 type-label ${selected ? 'text-accent' : 'text-ink'}`}>{title}</Text>
      </TapTarget>
    );
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      className="flex-1 bg-surface"
      contentInsetAdjustmentBehavior="never"
      contentContainerClassName="gap-5 px-4"
      contentContainerStyle={{ paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16 }}
    >
      <View className="flex-row items-center gap-3 px-1 pb-1">
        {user ? (
          <>
            <ProfileAvatar name={user.name} uri={user.avatar} size={46} />
            <View className="min-w-0 flex-1">
              <Text numberOfLines={1} className="type-heading text-ink">{user.name}</Text>
              <Text numberOfLines={1} className="type-detail text-muted">{user.email}</Text>
            </View>
          </>
        ) : isPending ? (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Memuat profil"
            className="min-h-12 flex-1 flex-row items-center gap-3"
          >
            <Skeleton className="size-[46px] shrink-0 rounded-full" />
            <View className="flex-1 gap-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3.5 w-full" />
            </View>
          </View>
        ) : <View className="flex-1" />}
        <IconButton label="Tutup menu" icon="close-line" onPress={navigation.closeDrawer} />
      </View>
      <View className="gap-1">
        {appTabs.map(({ href, title, icon }) => item(href, title, icon))}
      </View>
      <View className="gap-1 border-t border-line pt-3">
        {item('/attendance', 'Absensi GPS', 'map-pin-time-line')}
        {item('/gallery', 'Galeri JIMUN', 'gallery-line')}
        {item('/notifications', 'Notifikasi', notificationIcon)}
        {item('/preferences', 'Pengaturan', settingsIcon)}
      </View>
    </ScrollView>
  );
}
