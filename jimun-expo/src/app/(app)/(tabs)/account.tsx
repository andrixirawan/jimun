import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { use } from 'react';
import { Alert, Linking as SystemLinking, Text, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { SettingsRow } from '@/components/settings-row';
import { settingsIcon } from '@/constants/navigation';
import { useCurrentUser, useSignOut } from '@/hooks/use-session';
import { authError, laravelUrl } from '@/lib/api';
import { PushNotificationsContext } from '@/lib/push-notifications';

export default function AccountScreen() {
  const session = useCurrentUser();
  const signOut = useSignOut();
  const openPage = useMutation({ mutationFn: Linking.openURL });
  const openNotificationSettings = useMutation({ mutationFn: SystemLinking.openSettings });
  const push = use(PushNotificationsContext);
  const user = session.data;
  if (!user) return null;

  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || 'J';
  const busy = openPage.isPending || signOut.isPending;
  const refresh = () => session.refetch({ cancelRefetch: false });

  function confirmSignOut() {
    Alert.alert('Keluar dari JIMUN?', 'Kamu bisa masuk kembali dengan akun yang sama.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: () => signOut.mutate() },
    ], { cancelable: true });
  }

  return (
    <ScreenContent onRefresh={refresh}>
      <View className="items-center gap-1.5 py-3">
        <View className="mb-3 size-[82px] items-center justify-center rounded-full bg-selection" accessible={false}>
          <Text className="text-2xl font-bold text-accent">{initials}</Text>
        </View>
        <Text accessibilityRole="header" selectable className="text-center text-2xl font-bold text-ink">{user.name}</Text>
        <Text selectable className="text-center text-sm text-muted">{user.email}</Text>
        <Text className={`mt-0.5 text-center text-xs font-semibold ${user.email_verified_at ? 'text-accent' : 'text-muted'}`}>
          {user.email_verified_at ? 'Email terverifikasi' : 'Email belum terverifikasi'}
        </Text>
      </View>

      <View className="overflow-hidden rounded-2xl border border-line bg-surface">
        <SettingsRow
          label="Edit nama"
          icon={{ ios: 'person', android: 'person', web: 'person' }}
          disabled={busy}
          onPress={() => router.push('/edit-name')}
        />
        {!user.email_verified_at && (
          <SettingsRow
            label="Verifikasi email"
            icon={{ ios: 'envelope', android: 'mail', web: 'mail' }}
            disabled={busy}
            divider
            onPress={() => openPage.mutate(`${laravelUrl}/email/verify`)}
          />
        )}
        <SettingsRow
          label="Pengaturan akun di web"
          icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
          disabled={busy}
          divider
          onPress={() => openPage.mutate(`${laravelUrl}/settings/profile`)}
        />
        <SettingsRow label="Tema aplikasi" icon={settingsIcon} disabled={busy} divider onPress={() => router.push('/preferences')} />
      </View>
      {openPage.isError && <AccountError message="Gagal membuka halaman akun." />}

      {push && (
        <View className="gap-2.5 rounded-2xl border border-line bg-surface p-4">
          <Text accessibilityRole="header" className="text-[15px] font-semibold text-ink">Notifikasi push</Text>
          {push.registration.state === 'error' ? (
            <AccountError message={push.registration.message} />
          ) : (
            <Text accessibilityLiveRegion="polite" className="text-sm leading-5 text-muted">{push.registration.message}</Text>
          )}
          {push.registration.settings && (
            <AccountButton label="Buka pengaturan notifikasi" disabled={busy} busy={openNotificationSettings.isPending} onPress={() => openNotificationSettings.mutate()} />
          )}
          {openNotificationSettings.isError && <AccountError message="Gagal membuka pengaturan notifikasi. Coba lagi." />}
          {push.test && (push.test.state === 'error' ? (
            <AccountError message={push.test.message} />
          ) : (
            <Text accessibilityLiveRegion="polite" className="text-sm leading-5 text-muted">{push.test.message}</Text>
          ))}
          <AccountButton
            label="Kirim tes notifikasi"
            disabled={busy}
            busy={push.registration.state === 'checking' || push.test?.state === 'checking'}
            onPress={push.sendTest}
          />
        </View>
      )}

      <View className="overflow-hidden rounded-2xl border border-line bg-surface">
        <SettingsRow
          label="Keluar"
          icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
          disabled={busy}
          danger
          onPress={confirmSignOut}
        />
      </View>
      {signOut.isError && <AccountError message={authError(signOut.error, 'Gagal keluar. Coba lagi.')} />}
      {session.isRefetchError && (
        <View className="gap-2.5">
          <AccountError message={authError(session.error, 'Akun belum dapat dimuat ulang.')} />
          <AccountButton label="Muat ulang akun" disabled={busy} busy={session.isFetching} onPress={() => void refresh()} />
        </View>
      )}
    </ScreenContent>
  );
}
