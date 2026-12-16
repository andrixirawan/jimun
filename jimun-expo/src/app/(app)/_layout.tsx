import { Drawer } from 'expo-router/drawer';
import { useWindowDimensions } from 'react-native';

import { NavigationDrawer } from '@/components/navigation-drawer';
import { useTheme } from '@/hooks/use-theme';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppDrawer() {
  const theme = useTheme();
  const { width } = useWindowDimensions();

  return (
    <Drawer
      drawerContent={(props) => <NavigationDrawer {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: { width: Math.min(width * 0.84, 328), backgroundColor: theme.surface },
        overlayColor: 'rgba(23, 17, 45, 0.48)',
      }}
    >
      <Drawer.Screen name="(tabs)" />
    </Drawer>
  );
}
