import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';

import { AccountButton, AccountError, AccountPage } from '@/components/account-page';
import { useSignIn } from '@/hooks/use-session';
import { authError, laravelUrl } from '@/lib/api';

export default function RegisterScreen() {
  const signIn = useSignIn();
  const register = useMutation({ mutationFn: () => Linking.openURL(`${laravelUrl}/register`) });
  const web = process.env.EXPO_OS === 'web';
  const busy = web ? register.isPending : signIn.isPending;

  function backToSignIn() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  return (
    <AccountPage
      title="Daftar"
      description={web
        ? 'Buat akun JIMUN melalui browser.'
        : 'Pilih Daftar di halaman JIMUN yang terbuka, lalu lanjutkan kembali ke aplikasi.'}
      onBack={busy ? undefined : backToSignIn}
    >
      <AccountButton
        label={web ? 'Daftar di browser' : 'Lanjutkan ke browser'}
        variant="primary"
        icon={{ ios: 'safari', android: 'language', web: 'language' }}
        busy={busy}
        onPress={() => web ? register.mutate() : signIn.mutate({ type: 'browser' })}
      />
      {(signIn.isError || register.isError) && (
        <AccountError message={authError(signIn.error || register.error, 'Halaman pendaftaran gagal dibuka. Coba lagi.')} />
      )}
      <AccountButton label="Sudah punya akun? Masuk" variant="text" disabled={busy} onPress={backToSignIn} />
    </AccountPage>
  );
}
