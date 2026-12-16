import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { Keyboard, KeyboardAvoidingView } from 'react-native';
import { z } from 'zod';

import { AccountButton } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { FormField } from '@/components/ui/form-field';
import { useCurrentUser, useUpdateName } from '@/hooks/use-session';
import { authError } from '@/lib/api';

const profile = z.object({
  name: z.string().trim().min(1, 'Nama lengkap wajib diisi.')
    .refine((name) => Array.from(name).length <= 255, 'Nama maksimal 255 karakter.'),
});

export default function EditNameScreen() {
  const { data: user } = useCurrentUser();
  if (!user) return null;

  return <EditNameForm key={user.id} name={user.name} />;
}

function EditNameForm({ name }: { name: string }) {
  const update = useUpdateName();
  const { control, formState, handleSubmit, setError, clearErrors } = useForm({
    resolver: zodResolver(profile),
    defaultValues: { name },
  });

  const submit = handleSubmit(({ name: nextName }) => {
    if (update.isPending || nextName === name) return;
    Keyboard.dismiss();
    update.mutate(nextName, {
      onSuccess: () => router.dismissTo('/account'),
      onError: (error) => {
        const message = isAxiosError<{ errors?: { name?: string[] } }>(error)
          ? error.response?.data?.errors?.name?.[0]
          : undefined;
        setError('name', { type: 'server', message: message ?? authError(error, 'Nama belum bisa disimpan. Coba lagi.') });
      },
    });
  });

  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScreenContent standalone>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <FormField
              ref={field.ref}
              label="Nama lengkap"
              icon={{ ios: 'person', android: 'person', web: 'person' }}
              autoCapitalize="words"
              autoComplete="name"
              editable={!update.isPending}
              onBlur={field.onBlur}
              onChangeText={(text) => {
                field.onChange(text);
                if (fieldState.error?.type === 'server') clearErrors('name');
              }}
              onSubmitEditing={() => void submit()}
              returnKeyType="done"
              value={field.value}
              error={fieldState.error?.message}
            />
          )}
        />
        <AccountButton
          label="Simpan perubahan"
          variant="primary"
          busy={update.isPending}
          disabled={!formState.isDirty}
          onPress={() => void submit()}
        />
      </ScreenContent>
    </KeyboardAvoidingView>
  );
}
