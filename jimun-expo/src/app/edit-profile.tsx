import { zodResolver } from '@hookform/resolvers/zod';
import { isAxiosError } from 'axios';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Keyboard, KeyboardAvoidingView, Text, View } from 'react-native';
import { z } from 'zod';

import { AccountButton, AccountError } from '@/components/account-page';
import { ProfileAvatar } from '@/components/profile-avatar';
import { ScreenContent } from '@/components/screen-content';
import { FormField } from '@/components/ui/form-field';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentUser, useUpdateProfile } from '@/hooks/use-session';
import { authError } from '@/lib/api';
import type { User } from '@/lib/auth';

const profile = z.object({
  name: z.string().trim().min(1, 'Nama lengkap wajib diisi.')
    .refine((name) => Array.from(name).length <= 255, 'Nama maksimal 255 karakter.'),
  email: z.string().trim().max(255, 'Email maksimal 255 karakter.')
    .pipe(z.email('Masukkan alamat email yang valid.')),
  phone: z.string().trim().max(32, 'Nomor telepon maksimal 32 karakter.')
    .refine((phone) => !phone || /^\+?[0-9() .-]*[0-9][0-9() .-]*$/.test(phone), 'Masukkan nomor telepon yang valid.'),
});

const fields = [
  { name: 'name', label: 'Nama lengkap', icon: 'user-3-line', autoCapitalize: 'words', autoComplete: 'name', keyboardType: 'default' },
  { name: 'email', label: 'Alamat email', icon: 'mail-line', autoCapitalize: 'none', autoComplete: 'email', keyboardType: 'email-address' },
  { name: 'phone', label: 'Nomor telepon', icon: 'phone-line', autoCapitalize: 'none', autoComplete: 'tel', keyboardType: 'phone-pad' },
] as const;

export default function EditProfileScreen() {
  const { data: user, isPending } = useCurrentUser();
  if (isPending) {
    return (
      <ScreenContent standalone>
        <Skeleton label="Memuat profil" className="size-[82px] self-center rounded-full" />
        {fields.map(({ name }) => <Skeleton key={name} className="h-13 w-full rounded-xl" />)}
      </ScreenContent>
    );
  }
  if (!user) return null;

  return <EditProfileForm key={user.id} user={user} />;
}

function EditProfileForm({ user }: { user: User }) {
  const update = useUpdateProfile();
  const [avatarUri, setAvatarUri] = useState<string>();
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const { control, formState, handleSubmit, setError, clearErrors } = useForm({
    resolver: zodResolver(profile),
    defaultValues: { name: user.name, email: user.email, phone: user.phone ?? '' },
  });
  const busy = pickingPhoto || update.isPending;

  async function pickPhoto() {
    if (busy) return;
    Keyboard.dismiss();
    clearErrors('root');
    setPickingPhoto(true);
    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        shape: 'oval',
        quality: 1,
      });
      if (result.canceled) return;

      const source = await ImageManipulator.manipulate(result.assets[0].uri).renderAsync();
      const { width, height } = source;
      const side = Math.min(width, height);
      let image = source;
      if (width !== height || side > 1024) {
        const editor = ImageManipulator.manipulate(source);
        if (width !== height) {
          editor.crop({
            originX: Math.floor((width - side) / 2),
            originY: Math.floor((height - side) / 2),
            width: side,
            height: side,
          });
        }
        if (side > 1024) editor.resize({ width: 1024 });
        image = await editor.renderAsync();
      }
      const photo = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      setAvatarUri(photo.uri);
    } catch {
      setError('root.photo', { message: 'Foto belum bisa dibuka. Coba pilih foto lain.' });
    } finally {
      setPickingPhoto(false);
    }
  }

  const submit = handleSubmit(({ name, email, phone }) => {
    if (busy || (!formState.isDirty && !avatarUri)) return;
    const changes = {
      ...(formState.dirtyFields.name ? { name } : {}),
      ...(formState.dirtyFields.email ? { email } : {}),
      ...(formState.dirtyFields.phone ? { phone: phone || null } : {}),
      avatarUri,
    };
    Keyboard.dismiss();
    clearErrors('root.save');
    update.mutate(changes, {
      onSuccess: () => router.dismissTo('/account'),
      onError: (error) => {
        const messages = isAxiosError<{ errors?: Record<string, string[]> }>(error)
          && error.response?.status === 422 ? error.response.data.errors : undefined;
        if (messages) {
          for (const { name: field } of fields) {
            const message = messages[field]?.[0];
            if (message) setError(field, { type: 'server', message });
          }
          if (messages.avatar?.[0]) setError('root.photo', { message: messages.avatar[0] });
        } else {
          setError('root.save', { message: authError(error, 'Profil belum bisa disimpan. Coba lagi.') });
        }
      },
    });
  });

  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScreenContent standalone>
        <View className="items-center">
          <View className="mb-3">
            <ProfileAvatar name={user.name} uri={avatarUri ?? user.avatar} />
            {pickingPhoto && <Skeleton label="Menyiapkan foto profil" className="absolute inset-0 rounded-full" />}
          </View>
          <AccountButton label="Pilih dan atur foto profil" variant="text" busy={pickingPhoto} disabled={update.isPending} onPress={() => void pickPhoto()} />
        </View>
        {formState.errors.root?.photo?.message && <AccountError message={formState.errors.root.photo.message} />}
        {fields.map(({ name, ...props }) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field, fieldState }) => (
              <FormField
                {...props}
                ref={field.ref}
                editable={!busy}
                onBlur={field.onBlur}
                onChangeText={(text) => {
                  field.onChange(text);
                  if (fieldState.error?.type === 'server') clearErrors(name);
                }}
                value={field.value}
                error={fieldState.error?.message}
              />
            )}
          />
        ))}
        {formState.dirtyFields.email && (
          <Text className="type-detail text-muted">Alamat email baru perlu diverifikasi lagi setelah disimpan.</Text>
        )}
        {formState.errors.root?.save?.message && <AccountError message={formState.errors.root.save.message} />}
        <AccountButton
          label="Simpan perubahan"
          variant="primary"
          busy={update.isPending}
          disabled={pickingPhoto || (!formState.isDirty && !avatarUri)}
          onPress={() => void submit()}
        />
      </ScreenContent>
    </KeyboardAvoidingView>
  );
}
