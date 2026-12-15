import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { ActivityIndicator, Button, Platform } from 'react-native';

import { AccountPage } from '@/components/account-page';
import { ThemedText } from '@/components/themed-text';
import { useCurrentUser, useSignIn } from '@/hooks/use-session';
import { authError, laravelUrl } from '@/lib/api';

export default function SignInScreen() {
  const session = useCurrentUser();
  const signIn = useSignIn();
  const openPage = useMutation({ mutationFn: Linking.openURL });
  const webUrl = process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:5174';

  if (Platform.OS === 'web') {
    return (
      <AccountPage title="JIMUN">
        <Button title="Buka JIMUN Web" onPress={() => openPage.mutate(webUrl)} />
        {openPage.isError && <ThemedText accessibilityRole="alert">Gagal membuka JIMUN Web.</ThemedText>}
      </AccountPage>
    );
  }

  return (
    <AccountPage title="JIMUN">
      {session.fetchStatus === 'paused' ? (
        <>
          <ThemedText accessibilityRole="alert">Sambungkan internet untuk memeriksa sesi.</ThemedText>
          <Button title="Coba lagi" onPress={() => void session.refetch()} />
        </>
      ) : session.isPending ? (
        <ActivityIndicator accessibilityLabel="Memeriksa sesi" />
      ) : session.isError ? (
        <>
          <ThemedText accessibilityRole="alert">
            {authError(session.error, 'Sesi belum dapat diperiksa. Coba lagi.')}
          </ThemedText>
          <Button title="Coba lagi" disabled={session.isFetching} onPress={() => void session.refetch()} />
        </>
      ) : (
        <>
          <Button
            title={signIn.isPending ? 'Menunggu proses masuk…' : 'Masuk atau daftar'}
            disabled={signIn.isPending}
            onPress={() => signIn.mutate()}
          />
          <Button
            title="Lupa kata sandi"
            disabled={signIn.isPending || openPage.isPending}
            onPress={() => openPage.mutate(`${laravelUrl}/forgot-password`)}
          />
          {signIn.isError && (
            <ThemedText accessibilityRole="alert">
              {authError(signIn.error, 'Gagal masuk. Mulai lagi dari aplikasi JIMUN.')}
            </ThemedText>
          )}
          {openPage.isError && (
            <ThemedText accessibilityRole="alert">Gagal membuka halaman pemulihan kata sandi.</ThemedText>
          )}
        </>
      )}
    </AccountPage>
  );
}
