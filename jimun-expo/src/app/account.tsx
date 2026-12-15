import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { Button } from 'react-native';

import { AccountPage } from '@/components/account-page';
import { ThemedText } from '@/components/themed-text';
import { useCurrentUser, useSignOut } from '@/hooks/use-session';
import { authError, laravelUrl } from '@/lib/api';

export default function AccountScreen() {
  const session = useCurrentUser();
  const signOut = useSignOut();
  const openPage = useMutation({ mutationFn: Linking.openURL });
  const user = session.data;

  if (!user) return null;

  return (
    <AccountPage title="Akun JIMUN">
      <ThemedText type="smallBold">{user.name}</ThemedText>
      <ThemedText themeColor="textSecondary">{user.email}</ThemedText>
      {!user.email_verified_at && (
        <Button
          title="Verifikasi email"
          disabled={openPage.isPending || signOut.isPending}
          onPress={() => openPage.mutate(`${laravelUrl}/email/verify`)}
        />
      )}
      <Button
        title="Pengaturan akun"
        disabled={openPage.isPending || signOut.isPending}
        onPress={() => openPage.mutate(`${laravelUrl}/settings/profile`)}
      />
      <Button
        title={signOut.isPending ? 'Sedang keluar…' : 'Keluar'}
        disabled={signOut.isPending}
        onPress={() => signOut.mutate()}
      />
      {session.isError && (
        <>
          <ThemedText accessibilityRole="alert">
            {authError(session.error, 'Akun belum dapat dimuat ulang.')}
          </ThemedText>
          <Button
            title="Muat ulang akun"
            disabled={signOut.isPending || session.isFetching}
            onPress={() => void session.refetch()}
          />
        </>
      )}
      {signOut.isError && (
        <ThemedText accessibilityRole="alert">
          {authError(signOut.error, 'Gagal keluar. Coba lagi.')}
        </ThemedText>
      )}
      {openPage.isError && <ThemedText accessibilityRole="alert">Gagal membuka halaman akun.</ThemedText>}
    </AccountPage>
  );
}
