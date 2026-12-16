import { router } from 'expo-router';

import { AccountError, AccountPage } from '@/components/account-page';
import { CredentialsForm } from '@/components/credentials-form';
import { useSigningIn } from '@/hooks/use-session';

export default function RegisterScreen() {
  const busy = useSigningIn();

  function backToSignIn() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  return (
    <AccountPage title="Daftar" onBack={busy ? undefined : backToSignIn}>
      {process.env.EXPO_OS === 'web'
        ? <AccountError message="Pendaftaran tersedia di aplikasi JIMUN untuk Android dan iOS." />
        : <CredentialsForm register />}
    </AccountPage>
  );
}
