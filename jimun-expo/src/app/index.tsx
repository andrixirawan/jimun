import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { AccountButton, AccountError, AccountPage } from '@/components/account-page';
import { TwoFactorForm } from '@/components/two-factor-form';
import { useCurrentUser, useSignIn } from '@/hooks/use-session';
import { authError, googleSignInError, laravelUrl } from '@/lib/api';

const webUrl = process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:5174';

export default function SignInScreen() {
  const session = useCurrentUser();
  const signIn = useSignIn();
  const openPage = useMutation({ mutationFn: Linking.openURL });
  const [twoFactorToken, setTwoFactorToken] = useState<string>();
  const busy = signIn.isPending || openPage.isPending;

  if (process.env.EXPO_OS === 'web') {
    return (
      <AccountPage title="Masuk" description="Masuk ke akun JIMUN melalui aplikasi web.">
        <AccountButton label="Buka JIMUN Web" variant="primary" onPress={() => openPage.mutate(webUrl)} busy={openPage.isPending} />
        {openPage.isError && <AccountError message="Gagal membuka JIMUN Web." />}
        <AccountButton label="Belum punya akun? Daftar" variant="text" onPress={() => router.push('/register')} />
      </AccountPage>
    );
  }

  if (twoFactorToken && !session.isError) {
    return <TwoFactorForm token={twoFactorToken} onBack={() => setTwoFactorToken(undefined)} />;
  }

  return (
    <AccountPage title="Masuk" description="Lanjutkan dengan akun JIMUN.">
      {session.fetchStatus === 'paused' || session.isError ? (
        <>
          <AccountError message={session.fetchStatus === 'paused'
            ? 'Sambungkan internet untuk memeriksa sesi.'
            : authError(session.error, 'Sesi belum dapat diperiksa. Coba lagi.')}
          />
          <AccountButton label="Coba lagi" variant="primary" busy={session.isFetching} onPress={() => void session.refetch()} />
        </>
      ) : session.isPending ? (
        <ActivityIndicator colorClassName="accent-accent" accessibilityLabel="Memeriksa sesi" />
      ) : (
        <>
          <AccountButton
            label="Masuk di browser"
            variant="primary"
            icon={{ ios: 'envelope', android: 'mail', web: 'mail' }}
            busy={signIn.isPending && signIn.variables.type === 'browser'}
            disabled={busy}
            onPress={() => signIn.mutate({ type: 'browser' })}
          />
          {signIn.isError && signIn.variables?.type === 'browser' && (
            <AccountError message={authError(signIn.error, 'Gagal membuka sesi masuk. Coba lagi.')} />
          )}
          {process.env.EXPO_OS === 'android' && (
            <>
              <View className="my-1 flex-row items-center gap-3">
                <View className="h-px flex-1 bg-line" />
                <Text className="text-sm text-muted">atau</Text>
                <View className="h-px flex-1 bg-line" />
              </View>
              <AccountButton
                label="Masuk dengan Google"
                variant="google"
                busy={signIn.isPending && signIn.variables.type === 'google'}
                disabled={busy}
                onPress={() => signIn.mutate({ type: 'google' }, {
                  onSuccess: (result) => {
                    if (typeof result === 'object') setTwoFactorToken(result.twoFactorToken);
                  },
                })}
              />
              {signIn.isError && signIn.variables?.type === 'google' && <AccountError message={googleSignInError(signIn.error)} />}
            </>
          )}
          <AccountButton
            label="Lupa kata sandi?"
            variant="text"
            busy={openPage.isPending}
            disabled={busy}
            onPress={() => openPage.mutate(`${laravelUrl}/forgot-password`)}
          />
          {openPage.isError && <AccountError message="Gagal membuka halaman pemulihan kata sandi." />}
          <View className="mt-2 border-t border-line pt-2">
            <AccountButton label="Belum punya akun? Daftar" variant="text" disabled={busy} onPress={() => router.push('/register')} />
          </View>
        </>
      )}
    </AccountPage>
  );
}
