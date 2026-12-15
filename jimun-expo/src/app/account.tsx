import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { Text, View } from 'react-native';

import { AccountButton, AccountError, AccountPage } from '@/components/account-page';
import { ThemedText } from '@/components/themed-text';
import { useCurrentUser, useSignOut } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { authError, laravelUrl } from '@/lib/api';

export default function AccountScreen() {
  const theme = useTheme();
  const session = useCurrentUser();
  const signOut = useSignOut();
  const openPage = useMutation({ mutationFn: Linking.openURL });
  const user = session.data;
  if (!user) return null;

  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || 'J';
  const verifyUrl = `${laravelUrl}/email/verify`;
  const settingsUrl = `${laravelUrl}/settings/profile`;
  const busy = openPage.isPending || signOut.isPending;

  return (
    <AccountPage title="Akun JIMUN">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
        <View accessible={false} style={{ minWidth: 50, minHeight: 50, padding: 8, backgroundColor: '#D6F589', borderRadius: 16, justifyContent: 'center', alignItems: 'center' }}>
          <Text accessible={false} style={{ color: '#17261E', fontWeight: '700', fontSize: 19 }}>{initials}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <ThemedText selectable style={{ fontSize: 19, fontWeight: '700' }}>{user.name}</ThemedText>
          <ThemedText selectable type="small" themeColor="textSecondary">{user.email}</ThemedText>
          <ThemedText type="small" style={{ color: theme.accent }}>
            {user.email_verified_at ? 'Email terverifikasi' : 'Email belum terverifikasi'}
          </ThemedText>
        </View>
      </View>
      {!user.email_verified_at && (
        <AccountButton
          label="Verifikasi email"
          variant="primary"
          icon={{ ios: 'envelope', android: 'mail', web: 'mail' }}
          disabled={busy}
          busy={openPage.isPending && openPage.variables === verifyUrl}
          onPress={() => openPage.mutate(verifyUrl)}
        />
      )}
      <AccountButton
        label="Pengaturan akun"
        icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
        disabled={busy}
        busy={openPage.isPending && openPage.variables === settingsUrl}
        onPress={() => openPage.mutate(settingsUrl)}
      />
      <AccountButton
        label="Keluar"
        variant="text"
        disabled={busy}
        busy={signOut.isPending}
        onPress={() => signOut.mutate()}
      />
      {session.isError && (
        <>
          <AccountError message={authError(session.error, 'Akun belum dapat dimuat ulang.')} />
          <AccountButton label="Muat ulang akun" disabled={busy} busy={session.isFetching} onPress={() => void session.refetch()} />
        </>
      )}
      {signOut.isError && <AccountError message={authError(signOut.error, 'Gagal keluar. Coba lagi.')} />}
      {openPage.isError && <AccountError message="Gagal membuka halaman akun." />}
    </AccountPage>
  );
}
