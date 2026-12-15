import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';

export const unstable_settings = { initialRouteName: 'home' };

export default function AppTabs() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: styles.heading,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.outline },
        tabBarLabelStyle: styles.tabLabel,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Beranda',
          headerTitle: () => (
            <View style={styles.brand} accessibilityRole="header">
              <BrandMark size={34} />
              <ThemedText style={styles.wordmark}>JIMUN</ThemedText>
            </View>
          ),
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name={{ ios: focused ? 'house.fill' : 'house', android: 'home', web: 'home' }} size={23} tintColor={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Akun',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView name={{ ios: focused ? 'person.crop.circle.fill' : 'person.crop.circle', android: 'account_circle', web: 'account_circle' }} size={23} tintColor={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wordmark: { fontSize: 20, fontWeight: '800', letterSpacing: 1.8 },
  heading: { fontSize: 21, fontWeight: '700' },
  tabLabel: { fontSize: 12, fontWeight: '600' },
});
