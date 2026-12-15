import * as Linking from 'expo-linking';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Button, Platform, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { laravelUrl, loadUser, signIn, signOut, type User } from '@/lib/auth';

export default function HomeScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Platform.OS !== 'web');
  const [error, setError] = useState('');
  const busy = useRef(false);

  const run = useCallback(async (action: () => Promise<User | null>) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      setUser(await action());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not connect to JIMUN.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    busy.current = true;
    void loadUser()
      .then(setUser)
      .catch(() => setError('Could not check your session. Please try again.'))
      .finally(() => {
        busy.current = false;
        setLoading(false);
      });

    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run(loadUser);
    });

    return () => listener.remove();
  }, [run]);

  function openAccountPage(path: string) {
    void Linking.openURL(`${laravelUrl}${path}`).catch(() => {
      setError('Could not open your account settings.');
    });
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.content}>
        <ThemedText type="title">JIMUN</ThemedText>
        {loading && <ActivityIndicator accessibilityLabel="Checking your session" />}
        {error ? <ThemedText accessibilityRole="alert">{error}</ThemedText> : null}
        {Platform.OS === 'web' ? (
          <Button
            title="Open JIMUN web"
            onPress={() => void Linking.openURL(process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:5174')}
          />
        ) : user ? (
          <>
            <ThemedText type="smallBold">{user.name}</ThemedText>
            <ThemedText type="small">{user.email}</ThemedText>
            {!user.email_verified_at && (
              <Button title="Verify email" onPress={() => openAccountPage('/email/verify')} />
            )}
            <Button title="Manage account" disabled={loading} onPress={() => openAccountPage('/settings/profile')} />
            <Button
              title="Sign out"
              disabled={loading}
              onPress={() => void run(async () => {
                await signOut();
                return null;
              })}
            />
          </>
        ) : (
          <>
            <Button title="Sign in" disabled={loading} onPress={() => void run(signIn)} />
            {error ? <Button title="Retry session" onPress={() => void run(loadUser)} /> : null}
          </>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    gap: Spacing.three,
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.three,
  },
});
