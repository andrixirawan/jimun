import { router, Tabs, useNavigation } from 'expo-router';
import type { DrawerNavigationProp } from 'expo-router/drawer';
import type { ParamListBase } from 'expo-router/react-navigation';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/app-icon';
import { IconButton, TabButton } from '@/components/ui/tap-target';
import { appTabs, menuIcon, notificationIcon, settingsIcon } from '@/constants/navigation';
import { useTheme } from '@/hooks/use-theme';

export const unstable_settings = { initialRouteName: 'home' };

export default function AppTabs() {
  const theme = useTheme();
  const drawer = useNavigation<DrawerNavigationProp<ParamListBase>>('/(app)');
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        animation: reduceMotion ? 'none' : 'fade',
        headerStyle: {
          backgroundColor: theme.surface,
          // Match the native stack toolbar on Android, including the status bar inset.
          height: process.env.EXPO_OS === 'android' ? 56 + insets.top : undefined,
        },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        headerTitleAlign: 'center',
        headerTitleStyle: { fontSize: 18, fontWeight: '700' },
        headerLeftContainerStyle: { paddingStart: 12 },
        headerRightContainerStyle: { paddingEnd: 12 },
        headerLeft: () => <IconButton label="Buka menu" icon={menuIcon} onPress={() => drawer.openDrawer()} />,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.outline,
          height: 66 + insets.bottom,
          paddingHorizontal: 16,
        },
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarHideOnKeyboard: true,
        tabBarButton: (props) => <TabButton {...props} />,
      }}
    >
      {appTabs.map(({ route, title, icon, selectedIcon }) => (
        <Tabs.Screen
          key={route}
          name={route}
          options={{
            title,
            tabBarAccessibilityLabel: title,
            headerRight: route === 'home'
              ? () => <IconButton label="Notifikasi" icon={notificationIcon} onPress={() => router.push('/notifications')} />
              : route === 'account'
                ? () => <IconButton label="Pengaturan" icon={settingsIcon} onPress={() => router.push('/preferences')} />
                : undefined,
            tabBarIcon: ({ focused }) => (
              <View className={`h-9 w-14 items-center justify-center rounded-full ${focused ? 'bg-selection' : ''}`}>
                <AppIcon name={focused ? selectedIcon : icon} size={24} color={focused ? theme.accent : theme.textSecondary} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
