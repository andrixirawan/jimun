import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';

import { LoadingOverlay } from '@/components/loading-overlay';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { useCurrentUser, useSessionOperation } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { useSessionStore } from '@/lib/auth';
import { PushNotificationsContext } from '@/lib/push-notifications';

const queryClient = new QueryClient();
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function AuthStack() {
  const session = useCurrentUser();
  const operation = useSessionOperation();
  const theme = useTheme();
  const accessToken = useSessionStore((state) => state.accessToken);
  const signedIn = Boolean(session.data && accessToken);
  const pushNotifications = usePushNotifications(signedIn ? accessToken : null);
  const starting = !operation && session.isPending && session.isFetching && Platform.OS !== 'web';
  const busyLabel = starting ? 'Memeriksa sesi…' : operation;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }} onLayout={() => SplashScreen.hide()}>
      <StatusBar style={starting ? 'dark' : 'auto'} />
      <View
        style={{ flex: 1 }}
        importantForAccessibility={busyLabel ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={Boolean(busyLabel)}
      >
        <PushNotificationsContext.Provider value={pushNotifications}>
          <Stack screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.background },
            headerStyle: { backgroundColor: theme.background },
            headerTintColor: theme.text,
            headerShadowVisible: false,
          }}>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="index" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="(app)" />
              <Stack.Screen name="edit-name" options={{ title: 'Edit nama', headerShown: true }} />
            </Stack.Protected>
          </Stack>
        </PushNotificationsContext.Provider>
      </View>
      {busyLabel && <LoadingOverlay label={busyLabel} startup={starting} />}
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const palette = useTheme();
  const baseTheme = colorScheme === 'dark' ? DarkTheme : DefaultTheme;

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={{
        ...baseTheme,
        colors: {
          ...baseTheme.colors,
          primary: palette.accent,
          background: palette.background,
          card: palette.surface,
          text: palette.text,
          border: palette.outline,
        },
      }}>
        <AuthStack />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
