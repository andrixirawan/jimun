import { useMutation } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { AccountButton, AccountError, AccountPage } from '@/components/account-page';
import { ThemedText } from '@/components/themed-text';
import { useCurrentUser, useSignIn } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { authError, googleSignInError, laravelUrl } from '@/lib/api';

export default function SignInScreen() {
  const theme = useTheme();
  const session = useCurrentUser();
  const signIn = useSignIn();
  const openPage = useMutation({ mutationFn: Linking.openURL });
  const [twoFactorToken, setTwoFactorToken] = useState<string>();
  const [recovery, setRecovery] = useState(false);
  const [code, setCode] = useState('');
  const webUrl = process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:5174';

  function submitCode() {
    if (!twoFactorToken || signIn.isPending || !(recovery ? code.trim() : /^[0-9]{6}$/.test(code))) return;
    signIn.mutate({ type: 'two-factor', token: twoFactorToken, code: code.trim(), recovery });
  }

  if (process.env.EXPO_OS === 'web') {
    return (
      <AccountPage title="Selamat datang" description="Masuk atau buat akun JIMUN melalui aplikasi web.">
        <AccountButton label="Buka JIMUN Web" variant="primary" onPress={() => openPage.mutate(webUrl)} busy={openPage.isPending} />
        {openPage.isError && <AccountError message="Gagal membuka JIMUN Web." />}
      </AccountPage>
    );
  }

  if (twoFactorToken && !session.isError) {
    return (
      <AccountPage
        title="Verifikasi dua langkah"
        description={recovery ? 'Masukkan salah satu kode pemulihan akun JIMUN.' : 'Masukkan enam digit dari aplikasi autentikator.'}
      >
        <View style={{ gap: 7 }}>
          <ThemedText type="smallBold">{recovery ? 'Kode pemulihan' : 'Kode autentikator'}</ThemedText>
          <TextInput
            accessibilityLabel={recovery ? 'Kode pemulihan' : 'Kode autentikator'}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!signIn.isPending}
            inputMode={recovery ? 'text' : 'numeric'}
            maxLength={recovery ? 128 : 6}
            onChangeText={setCode}
            onSubmitEditing={submitCode}
            placeholder={recovery ? 'Masukkan kode pemulihan' : '000000'}
            placeholderTextColor={theme.textSecondary}
            returnKeyType="done"
            secureTextEntry={recovery}
            value={code}
            style={{ color: theme.text, borderColor: theme.outline, borderWidth: 1, borderRadius: 14, padding: 14, minHeight: 50, fontSize: 16 }}
          />
        </View>
        {signIn.isError && <AccountError message={googleSignInError(signIn.error)} />}
        <AccountButton
          label="Verifikasi"
          variant="primary"
          busy={signIn.isPending}
          disabled={!(recovery ? code.trim() : /^[0-9]{6}$/.test(code))}
          onPress={submitCode}
        />
        <AccountButton
          label={recovery ? 'Gunakan aplikasi autentikator' : 'Gunakan kode pemulihan'}
          variant="text"
          disabled={signIn.isPending}
          onPress={() => {
            signIn.reset();
            setCode('');
            setRecovery(!recovery);
          }}
        />
        <AccountButton
          label="Kembali ke pilihan masuk"
          disabled={signIn.isPending}
          onPress={() => {
            signIn.reset();
            setTwoFactorToken(undefined);
            setCode('');
            setRecovery(false);
          }}
        />
      </AccountPage>
    );
  }

  return (
    <AccountPage title="Masuk ke JIMUN" description="Pilih cara masuk untuk melanjutkan ke akunmu.">
      {session.fetchStatus === 'paused' || session.isError ? (
        <>
          <AccountError message={session.fetchStatus === 'paused'
            ? 'Sambungkan internet untuk memeriksa sesi.'
            : authError(session.error, 'Sesi belum dapat diperiksa. Coba lagi.')}
          />
          <AccountButton label="Coba lagi" variant="primary" busy={session.isFetching} onPress={() => void session.refetch()} />
        </>
      ) : session.isPending ? (
        <ActivityIndicator color={theme.accent} accessibilityLabel="Memeriksa sesi" style={{ minHeight: 48 }} />
      ) : (
        <>
          {process.env.EXPO_OS === 'android' && (
            <AccountButton
              label="Masuk dengan Google"
              variant="google"
              busy={signIn.isPending && signIn.variables.type === 'google'}
              disabled={signIn.isPending || openPage.isPending}
              onPress={() => signIn.mutate({ type: 'google' }, {
                onSuccess: (result) => {
                  if (typeof result === 'object') setTwoFactorToken(result.twoFactorToken);
                },
              })}
            />
          )}
          <AccountButton
            label="Masuk atau daftar di browser"
            variant={process.env.EXPO_OS === 'android' ? 'secondary' : 'primary'}
            icon={{ ios: 'safari', android: 'language', web: 'language' }}
            busy={signIn.isPending && signIn.variables.type === 'browser'}
            disabled={signIn.isPending || openPage.isPending}
            onPress={() => signIn.mutate({ type: 'browser' })}
          />
          <AccountButton
            label="Lupa kata sandi"
            variant="text"
            busy={openPage.isPending}
            disabled={signIn.isPending}
            onPress={() => openPage.mutate(`${laravelUrl}/forgot-password`)}
          />
          {signIn.isError && <AccountError message={signIn.variables?.type === 'google'
            ? googleSignInError(signIn.error)
            : authError(signIn.error, 'Gagal masuk. Mulai lagi dari aplikasi JIMUN.')}
          />}
          {openPage.isError && <AccountError message="Gagal membuka halaman pemulihan kata sandi." />}
        </>
      )}
    </AccountPage>
  );
}
