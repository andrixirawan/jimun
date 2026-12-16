import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Keyboard } from 'react-native';
import { z } from 'zod';

import { AccountButton, AccountPage } from '@/components/account-page';
import { FormField } from '@/components/ui/form-field';
import { useSignIn } from '@/hooks/use-session';
import { googleSignInError } from '@/lib/api';

const authenticator = z.object({ code: z.string().trim().regex(/^[0-9]{6}$/, 'Masukkan enam digit dari aplikasi autentikator.') });
const recoveryCode = z.object({ code: z.string().trim().min(1, 'Masukkan kode pemulihan.').max(128, 'Kode pemulihan terlalu panjang.') });

export function TwoFactorForm({ token, onBack }: { token: string; onBack: () => void }) {
  const signIn = useSignIn();
  const [recovery, setRecovery] = useState(false);
  const { control, handleSubmit, reset, setError, clearErrors } = useForm({
    resolver: zodResolver(recovery ? recoveryCode : authenticator),
    defaultValues: { code: '' },
  });
  const label = recovery ? 'Kode pemulihan' : 'Kode autentikator';

  const submit = handleSubmit(({ code }) => {
    if (signIn.isPending) return;
    Keyboard.dismiss();
    signIn.mutate({ type: 'two-factor', token, code, recovery }, {
      onError: (error) => setError('code', { type: 'server', message: googleSignInError(error) }),
    });
  });

  return (
    <AccountPage
      title="Verifikasi dua langkah"
      description={recovery ? 'Gunakan salah satu kode pemulihan akunmu.' : 'Masukkan kode dari aplikasi autentikator.'}
      onBack={signIn.isPending ? undefined : onBack}
    >
      <Controller
        control={control}
        name="code"
        render={({ field, fieldState }) => (
          <FormField
            key={label}
            ref={field.ref}
            label={label}
            icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={recovery ? 'off' : 'one-time-code'}
            editable={!signIn.isPending}
            inputMode={recovery ? 'text' : 'numeric'}
            maxLength={recovery ? 128 : 6}
            onBlur={field.onBlur}
            onChangeText={(value) => {
              field.onChange(value);
              if (fieldState.error?.type === 'server') clearErrors('code');
            }}
            onSubmitEditing={() => void submit()}
            placeholder={recovery ? 'Masukkan kode pemulihan' : '000000'}
            returnKeyType="done"
            secureTextEntry={recovery}
            value={field.value}
            error={fieldState.error?.message}
          />
        )}
      />
      <AccountButton label="Verifikasi" variant="primary" busy={signIn.isPending} onPress={() => void submit()} />
      <AccountButton
        label={recovery ? 'Gunakan aplikasi autentikator' : 'Gunakan kode pemulihan'}
        variant="text"
        disabled={signIn.isPending}
        onPress={() => {
          signIn.reset();
          reset();
          setRecovery(!recovery);
        }}
      />
    </AccountPage>
  );
}
