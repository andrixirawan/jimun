import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';

import { AccountError } from '@/components/account-page';
import { BrandMark } from '@/components/brand-mark';
import { ScreenContent } from '@/components/screen-content';
import { SettingsRow } from '@/components/settings-row';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useCurrentUser } from '@/hooks/use-session';
import { laravelUrl } from '@/lib/api';

export default function HomeScreen() {
  const { data: user } = useCurrentUser();
  const openWeb = useMutation({ mutationFn: Linking.openURL });
  if (!user) return null;

  const firstName = user.name.trim().split(/\s+/)[0];
  const webUrl = process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:5174';

  return (
    <ScreenContent>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <BrandMark size={46} />
          <ThemedText type="smallBold" style={styles.kicker}>JIMUN</ThemedText>
        </View>
        <Text accessibilityRole="header" style={styles.greeting}>Halo, {firstName}.</Text>
        <Text style={styles.description}>Kelola profil dan akses akunmu dari sini.</Text>
      </View>
      <View>
        <ThemedText accessibilityRole="header" style={styles.sectionTitle}>Akses cepat</ThemedText>
        <SettingsRow
          label="Profil saya"
          detail="Lihat informasi dan ubah nama"
          icon={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
          onPress={() => router.navigate('/account')}
        />
        {!user.email_verified_at && (
          <SettingsRow
            label="Verifikasi email"
            detail="Konfirmasi alamat email akunmu"
            icon={{ ios: 'envelope', android: 'mail', web: 'mail' }}
            disabled={openWeb.isPending}
            onPress={() => openWeb.mutate(`${laravelUrl}/email/verify`)}
          />
        )}
        <SettingsRow
          label="JIMUN Web"
          detail="Buka aplikasi di browser"
          icon={{ ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' }}
          disabled={openWeb.isPending}
          onPress={() => openWeb.mutate(webUrl)}
        />
      </View>
      {openWeb.isError && <AccountError message="Halaman belum bisa dibuka. Coba lagi." />}
    </ScreenContent>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 220, backgroundColor: Brand.ink, borderRadius: 22, padding: 24, justifyContent: 'flex-end', gap: 10 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 12 },
  kicker: { color: Brand.lime, letterSpacing: 2 },
  greeting: { color: '#FFFFFF', fontSize: 42, lineHeight: 48, fontWeight: '700', letterSpacing: -1.6 },
  description: { color: '#DDD2F8', fontSize: 15, lineHeight: 22 },
  sectionTitle: { fontSize: 19, lineHeight: 26, fontWeight: '700', paddingBottom: 5 },
});
