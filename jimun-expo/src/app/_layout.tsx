import '@/global.css';
import '@/lib/attendance-notification';

import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LoadingOverlay } from '@/components/loading-overlay';
import { IconButton } from '@/components/ui/tap-target';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { useCurrentUser, useSigningOut } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { restoreAppearance } from '@/lib/appearance';
import { useSessionStore } from '@/lib/auth';
import { PushNotificationsContext } from '@/lib/push-notifications';

const queryClient = new QueryClient();
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function AuthStack() {
  const session = useCurrentUser();
  const signingOut = useSigningOut();
  const theme = useTheme();
  const accessToken = useSessionStore((state) => state.accessToken);
  const signedIn = Boolean(session.data && accessToken);
  const pushNotifications = usePushNotifications(signedIn ? accessToken : null);
  const starting = !signingOut && session.isPending && session.isFetching && Platform.OS !== 'web';
  const busyLabel = starting ? 'Memeriksa sesi…' : signingOut ? 'Sedang keluar…' : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }} onLayout={() => SplashScreen.hide()}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <View
        style={{ flex: 1 }}
        importantForAccessibility={busyLabel ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={Boolean(busyLabel)}
      >
        <PushNotificationsContext.Provider value={pushNotifications}>
          <Stack screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.background },
            headerStyle: { backgroundColor: theme.surface },
            headerTintColor: theme.text,
            headerShadowVisible: false,
            headerTitleStyle: { fontSize: 18, fontWeight: '700' },
            headerBackVisible: false,
            headerLeft: ({ canGoBack }) => canGoBack
              ? <IconButton label="Kembali" icon="arrow-left-line" onPress={() => router.back()} />
              : null,
          }}>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="index" />
              <Stack.Screen name="register" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn}>
              <Stack.Screen name="(app)" />
              <Stack.Screen name="multiplication" options={{ title: 'Latihan perkalian' }} />
              <Stack.Screen name="sudoku" options={{ title: 'Sudoku' }} />
              <Stack.Screen name="notifications" options={{ title: 'Notifikasi', headerShown: true }} />
              <Stack.Screen name="preferences" options={{ title: 'Pengaturan', headerShown: true }} />
              <Stack.Screen name="attendance" options={{ title: 'Absensi GPS', headerShown: false }} />
              <Stack.Screen name="attendance-settings" options={{ title: 'Lokasi absensi', headerShown: true }} />
              <Stack.Screen name="gallery" options={{ title: 'Galeri JIMUN', headerShown: true }} />
              <Stack.Screen name="gallery-camera" options={{ title: 'Kamera', headerShown: true }} />
              <Stack.Screen name="edit-profile" options={{ title: 'Edit profil', headerShown: true }} />
            </Stack.Protected>
          </Stack>
        </PushNotificationsContext.Provider>
      </View>
      {busyLabel && <LoadingOverlay label={busyLabel} startup={starting} />}
    </View>
  );
}

export default function RootLayout() {
  const palette = useTheme();
  const baseTheme = palette.dark ? DarkTheme : DefaultTheme;

  useEffect(() => {
    void restoreAppearance();
  }, []);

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
        <GestureHandlerRootView style={{ flex: 1 }}>
          <AuthStack />
        </GestureHandlerRootView>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
