import { router, Tabs, useNavigation } from 'expo-router';
import type { DrawerNavigationProp } from 'expo-router/drawer';
import type { ParamListBase } from 'expo-router/react-navigation';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { IconButton, TabButton } from '@/components/ui/tap-target';
import { appTabs, menuIcon, notificationIcon, settingsIcon } from '@/constants/navigation';
import { useTheme } from '@/hooks/use-theme';

export const unstable_settings = { initialRouteName: 'home' };

export default function AppTabs() {
  const theme = useTheme();
  const drawer = useNavigation<DrawerNavigationProp<ParamListBase>>('/(app)');
  const reduceMotion = useReducedMotion();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        animation: reduceMotion ? 'none' : 'fade',
        headerStyle: { backgroundColor: theme.surface },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        headerTitleAlign: 'center',
        headerTitleStyle: { fontSize: 17, fontWeight: '700' },
        headerLeftContainerStyle: { paddingStart: 12 },
        headerRightContainerStyle: { paddingEnd: 12 },
        headerLeft: () => <IconButton label="Buka menu" icon={menuIcon} onPress={() => drawer.openDrawer()} />,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.outline },
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarHideOnKeyboard: true,
        tabBarButton: (props) => <TabButton {...props} />,
      }}
    >
      {appTabs.map(({ route, title, icon }) => (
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
            tabBarIcon: ({ color }) => route === 'create' ? (
              <View className="size-8 items-center justify-center overflow-hidden rounded-full">
                <LinearGradient colors={theme.gradient} style={StyleSheet.absoluteFill} />
                <SymbolView name={icon} size={20} tintColor="#fff" />
              </View>
            ) : <SymbolView name={icon} size={23} tintColor={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
