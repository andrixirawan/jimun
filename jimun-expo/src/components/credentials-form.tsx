import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { Controller, useForm } from 'react-hook-form';
import { Keyboard } from 'react-native';
import { z } from 'zod';

import { AccountButton, AccountError } from '@/components/account-page';
import { FormField } from '@/components/ui/form-field';
import { useSignIn } from '@/hooks/use-session';
import { signInError } from '@/lib/api';

const credentials = z.object({
  email: z.string().trim().max(255).pipe(z.email('Masukkan email yang valid.')),
  password: z.string().min(1, 'Masukkan kata sandi.'),
});
const registration = credentials.extend({
  name: z.string().trim().min(1, 'Masukkan nama lengkap.').max(255, 'Nama maksimal 255 karakter.'),
  password_confirmation: z.string().min(1, 'Ulangi kata sandi.'),
}).refine(({ password, password_confirmation }) => password === password_confirmation, {
  path: ['password_confirmation'],
  message: 'Kata sandi tidak sama.',
});

type Registration = z.infer<typeof registration>;
const registrationFields = ['name', 'email', 'password', 'password_confirmation'] as const;
const loginFields = ['email', 'password'] as const;
const labels = {
  name: 'Nama lengkap',
  email: 'Email',
  password: 'Kata sandi',
  password_confirmation: 'Ulangi kata sandi',
} as const;

export function CredentialsForm({ register = false, disabled, onChallenge }: {
  register?: boolean;
  disabled?: boolean;
  onChallenge?: (token: string) => void;
}) {
  const signIn = useSignIn();
  const { control, handleSubmit, setError, clearErrors, resetField, setFocus, formState } = useForm<Registration>({
    resolver: zodResolver(register ? registration : credentials.extend({
      name: z.string(),
      password_confirmation: z.string(),
    })),
    defaultValues: { name: '', email: '', password: '', password_confirmation: '' },
  });
  const fields = register ? registrationFields : loginFields;
  const busy = disabled || signIn.isPending;

  const submit = handleSubmit(({ email, password, name, password_confirmation }) => {
    if (busy) return;
    Keyboard.dismiss();
    signIn.mutate(register
      ? { type: 'register', email, password, name, password_confirmation }
      : { type: 'password', email, password }, {
      onSuccess: (result) => {
        if (typeof result === 'object') {
          resetField('password');
          onChallenge?.(result.twoFactorToken);
        }
      },
      onError: (error) => {
        const errors = isAxiosError<{ errors?: Partial<Record<keyof Registration, string[]>> }>(error)
          ? error.response?.data?.errors
          : undefined;
        let usedField = false;
        for (const key of fields) {
          const message = errors?.[key]?.[0];
          if (message) {
            setError(key, { type: 'server', message });
            usedField = true;
          }
        }
        if (!usedField) setError('root.server', { message: signInError(error) });
      },
    });
  });

  return (
    <>
      {fields.map((name, index) => {
        const next = fields[index + 1];
        const password = name === 'password' || name === 'password_confirmation';
        return (
          <Controller
            key={name}
            control={control}
            name={name}
            render={({ field, fieldState }) => (
              <FormField
                ref={field.ref}
                label={labels[name]}
                icon={password ? 'lock-line' : name === 'email' ? 'mail-line' : 'user-3-line'}
                autoCapitalize={name === 'name' ? 'words' : 'none'}
                autoComplete={password ? register ? 'new-password' : 'current-password' : name}
                autoCorrect={false}
                editable={!busy}
                inputMode={name === 'email' ? 'email' : 'text'}
                onBlur={field.onBlur}
                onChangeText={(value) => {
                  field.onChange(value);
                  if (fieldState.error?.type === 'server') clearErrors(name);
                  if (formState.errors.root?.server) clearErrors('root.server');
                }}
                onSubmitEditing={next ? () => setFocus(next) : () => void submit()}
                submitBehavior={next ? 'submit' : 'blurAndSubmit'}
                returnKeyType={next ? 'next' : 'done'}
                secureTextEntry={password}
                value={field.value}
                error={fieldState.error?.message}
              />
            )}
          />
        );
      })}
      {formState.errors.root?.server?.message && <AccountError message={formState.errors.root.server.message} />}
      <AccountButton label={register ? 'Daftar' : 'Masuk'} variant="primary" busy={signIn.isPending} disabled={busy} onPress={() => void submit()} />
    </>
  );
}
