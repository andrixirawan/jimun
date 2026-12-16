import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { use, useState } from 'react';
import { Linking as SystemLinking, Modal, Pressable, Text, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { SettingsRow } from '@/components/settings-row';
import { AppIcon } from '@/components/ui/app-icon';
import { settingsIcon } from '@/constants/navigation';
import { useCurrentUser, useSendVerificationEmail, useSignOut } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { authError } from '@/lib/api';
import { PushNotificationsContext } from '@/lib/push-notifications';

export default function AccountScreen() {
  const session = useCurrentUser();
  const signOut = useSignOut();
  const verification = useSendVerificationEmail();
  const theme = useTheme();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const openNotificationSettings = useMutation({ mutationFn: SystemLinking.openSettings });
  const push = use(PushNotificationsContext);
  const user = session.data;
  if (!user) return null;

  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || 'J';
  const busy = verification.isPending || signOut.isPending;
  const refresh = () => session.refetch({ cancelRefetch: false });

  return (
    <>
      <ScreenContent onRefresh={refresh}>
        <View className="items-center gap-1.5 py-3">
          <View className="mb-3 size-[82px] items-center justify-center rounded-full bg-selection" accessible={false}>
            <Text className="text-2xl font-bold text-accent">{initials}</Text>
          </View>
          <Text accessibilityRole="header" selectable className="text-center type-heading text-ink">{user.name}</Text>
          <Text selectable className="text-center type-body text-muted">{user.email}</Text>
          <View className="mt-2 flex-row items-center justify-center gap-1.5 rounded-full bg-selection px-3 py-1.5">
            {user.email_verified_at && <AppIcon name="checkbox-circle-fill" size={15} color={theme.accent} />}
            <Text className={`type-caption ${user.email_verified_at ? 'text-accent' : 'text-muted'}`}>
              {user.email_verified_at ? 'Email terverifikasi' : 'Email belum terverifikasi'}
            </Text>
          </View>
        </View>

        <View className="overflow-hidden rounded-2xl border border-line bg-surface">
          <SettingsRow label="Edit nama" icon="user-3-line" disabled={busy} onPress={() => router.push('/edit-name')} />
          {!user.email_verified_at && (
            <SettingsRow
              label={verification.isPending ? 'Mengirim…' : 'Kirim email verifikasi'}
              detail={verification.isSuccess ? 'Periksa kotak masuk email.' : undefined}
              icon="mail-line"
              disabled={busy}
              divider
              onPress={() => verification.mutate()}
            />
          )}
          <SettingsRow label="Tema aplikasi" icon={settingsIcon} disabled={busy} divider onPress={() => router.push('/preferences')} />
        </View>
        {verification.isError && <AccountError message={authError(verification.error, 'Email verifikasi belum bisa dikirim. Coba lagi.')} />}

        {push && (
          <View className="gap-2.5 rounded-2xl border border-line bg-surface p-4">
            <Text accessibilityRole="header" className="type-label text-ink">Notifikasi push</Text>
            {push.registration.state === 'error' ? (
              <AccountError message={push.registration.message} />
            ) : (
              <Text accessibilityLiveRegion="polite" className="type-detail text-muted">{push.registration.message}</Text>
            )}
            {push.registration.settings && (
              <AccountButton label="Buka pengaturan notifikasi" disabled={busy} busy={openNotificationSettings.isPending} onPress={() => openNotificationSettings.mutate()} />
            )}
            {openNotificationSettings.isError && <AccountError message="Gagal membuka pengaturan notifikasi. Coba lagi." />}
            {push.test && (push.test.state === 'error' ? (
              <AccountError message={push.test.message} />
            ) : (
              <Text accessibilityLiveRegion="polite" className="type-detail text-muted">{push.test.message}</Text>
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
            icon="logout-box-r-line"
            disabled={busy}
            danger
            onPress={() => setConfirmLogout(true)}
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
      <Modal
        visible={confirmLogout}
        transparent
        animationType="none"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setConfirmLogout(false)}
      >
        <View className="flex-1 items-center justify-center bg-[#151024]/65 p-6">
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            className="absolute inset-0"
            onPress={() => setConfirmLogout(false)}
          />
          <View
            accessibilityViewIsModal
            className="w-full max-w-[360px] gap-5 rounded-3xl border border-line bg-surface p-5"
          >
            <Text accessibilityRole="header" className="type-heading text-ink">Keluar dari akun?</Text>
            <View className="flex-row flex-wrap justify-end gap-2">
              <AccountButton label="Batal" variant="text" onPress={() => setConfirmLogout(false)} />
              <AccountButton label="Keluar" variant="danger" onPress={() => {
                setConfirmLogout(false);
                signOut.mutate();
              }} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
