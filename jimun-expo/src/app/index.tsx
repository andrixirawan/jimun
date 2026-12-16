import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AccountButton, AccountError, AccountPage } from '@/components/account-page';
import { CredentialsForm } from '@/components/credentials-form';
import { TwoFactorForm } from '@/components/two-factor-form';
import { useCurrentUser, useSignIn, useSigningIn } from '@/hooks/use-session';
import { authError, signInError } from '@/lib/api';

export default function SignInScreen() {
  const session = useCurrentUser();
  const signIn = useSignIn();
  const busy = useSigningIn();
  const [twoFactorToken, setTwoFactorToken] = useState<string>();

  if (twoFactorToken && !session.isError) {
    return <TwoFactorForm token={twoFactorToken} onBack={() => {
      signIn.reset();
      setTwoFactorToken(undefined);
    }} />;
  }

  return (
    <AccountPage title="Masuk">
      {process.env.EXPO_OS === 'web' ? (
        <AccountError message="Masuk tersedia di aplikasi JIMUN untuk Android dan iOS." />
      ) : session.fetchStatus === 'paused' || session.isError ? (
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
          <CredentialsForm disabled={signIn.isPending} onChallenge={setTwoFactorToken} />
          {process.env.EXPO_OS === 'android' && (
            <>
              <AccountButton
                label="Masuk dengan Google"
                variant="google"
                busy={signIn.isPending}
                disabled={busy}
                onPress={() => signIn.mutate({ type: 'google' }, {
                  onSuccess: (result) => {
                    if (typeof result === 'object') setTwoFactorToken(result.twoFactorToken);
                  },
                })}
              />
              {signIn.isError && <AccountError message={signInError(signIn.error)} />}
            </>
          )}
          <AccountButton label="Daftar akun" variant="text" disabled={busy} onPress={() => router.push('/register')} />
        </>
      )}
    </AccountPage>
  );
}
