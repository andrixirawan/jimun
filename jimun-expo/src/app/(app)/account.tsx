import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useContext } from 'react';
import { Linking as SystemLinking, StyleSheet, Text, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { SettingsRow } from '@/components/settings-row';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useCurrentUser, useSignOut } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { authError, laravelUrl } from '@/lib/api';
import { PushNotificationsContext } from '@/lib/push-notifications';

export default function AccountScreen() {
  const theme = useTheme();
  const session = useCurrentUser();
  const signOut = useSignOut();
  const openPage = useMutation({ mutationFn: Linking.openURL });
  const openNotificationSettings = useMutation({ mutationFn: SystemLinking.openSettings });
  const push = useContext(PushNotificationsContext);
  const user = session.data;
  if (!user) return null;

  const initials = user.name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || 'J';
  const busy = openPage.isPending || signOut.isPending;

  return (
    <ScreenContent>
      <View style={[styles.profile, { borderBottomColor: theme.outline }]}>
        <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.avatar}>
          <Text style={styles.initials}>{initials}</Text>
        </View>
        <ThemedText accessibilityRole="header" selectable style={styles.name}>{user.name}</ThemedText>
        <ThemedText selectable themeColor="textSecondary">{user.email}</ThemedText>
        <ThemedText type="smallBold" themeColor={user.email_verified_at ? 'accent' : 'textSecondary'}>
          {user.email_verified_at ? 'Email terverifikasi' : 'Email belum terverifikasi'}
        </ThemedText>
      </View>

      {push && (
        <View style={styles.error}>
          <ThemedText accessibilityRole="header" type="smallBold">Notifikasi push</ThemedText>
          {push.registration.state === 'error' ? (
            <AccountError message={push.registration.message} />
          ) : (
            <ThemedText accessibilityLiveRegion="polite" themeColor="textSecondary">{push.registration.message}</ThemedText>
          )}
          {push.registration.settings && (
            <AccountButton label="Buka pengaturan notifikasi" disabled={busy} busy={openNotificationSettings.isPending} onPress={() => openNotificationSettings.mutate()} />
          )}
          {openNotificationSettings.isError && <AccountError message="Gagal membuka pengaturan Android. Buka Pengaturan → Aplikasi → JIMUN → Notifikasi." />}
          {push.test && (push.test.state === 'error' ? (
            <AccountError message={push.test.message} />
          ) : (
            <ThemedText accessibilityLiveRegion="polite" themeColor="textSecondary">{push.test.message}</ThemedText>
          ))}
          <AccountButton
            label="Kirim tes notifikasi"
            disabled={busy}
            busy={push.registration.state === 'checking' || push.test?.state === 'checking'}
            onPress={push.sendTest}
          />
        </View>
      )}

      <View>
        <SettingsRow
          label="Edit nama"
          icon={{ ios: 'pencil', android: 'edit', web: 'edit' }}
          disabled={busy}
          onPress={() => router.push('/edit-name')}
        />
        {!user.email_verified_at && (
          <SettingsRow
            label="Verifikasi email"
            icon={{ ios: 'envelope', android: 'mail', web: 'mail' }}
            disabled={busy}
            onPress={() => openPage.mutate(`${laravelUrl}/email/verify`)}
          />
        )}
        <SettingsRow
          label="Pengaturan akun di web"
          icon={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
          disabled={busy}
          onPress={() => openPage.mutate(`${laravelUrl}/settings/profile`)}
        />
        <SettingsRow
          label="Keluar"
          icon={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
          disabled={busy}
          danger
          onPress={() => signOut.mutate()}
        />
      </View>

      {session.isError && (
        <View style={styles.error}>
          <AccountError message={authError(session.error, 'Akun belum dapat dimuat ulang.')} />
          <AccountButton label="Muat ulang akun" disabled={busy} busy={session.isFetching} onPress={() => void session.refetch()} />
        </View>
      )}
      {signOut.isError && <AccountError message={authError(signOut.error, 'Gagal keluar. Coba lagi.')} />}
      {openPage.isError && <AccountError message="Gagal membuka halaman akun." />}
    </ScreenContent>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: 'flex-start', gap: 5, paddingBottom: 24, borderBottomWidth: StyleSheet.hairlineWidth },
  avatar: { minWidth: 68, minHeight: 68, padding: 8, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: Brand.lime, marginBottom: 12 },
  initials: { color: Brand.ink, fontSize: 25, fontWeight: '800' },
  name: { fontSize: 33, lineHeight: 42, letterSpacing: -1.2, fontWeight: '700' },
  error: { gap: 10 },
});
