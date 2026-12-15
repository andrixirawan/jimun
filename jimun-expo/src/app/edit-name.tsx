import { isAxiosError } from 'axios';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { ThemedText } from '@/components/themed-text';
import { useCurrentUser, useUpdateName } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { authError } from '@/lib/api';

export default function EditNameScreen() {
  const theme = useTheme();
  const { data: user } = useCurrentUser();
  const update = useUpdateName();
  const [draft, setDraft] = useState<string>();
  if (!user) return null;

  const name = draft ?? user.name;
  const trimmedName = name.trim();
  const isTooLong = Array.from(trimmedName).length > 255;
  const canSave = Boolean(trimmedName) && !isTooLong && trimmedName !== user.name && !update.isPending;
  const message = isAxiosError<{ errors?: { name?: string[] } }>(update.error)
    ? update.error.response?.data?.errors?.name?.[0]
    : undefined;

  function save() {
    if (!canSave) return;
    Keyboard.dismiss();
    update.mutate(trimmedName, { onSuccess: () => router.dismissTo('/account') });
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
      <ScreenContent standalone>
        <View style={styles.field}>
          <ThemedText type="smallBold">Nama lengkap</ThemedText>
          <TextInput
            accessibilityLabel="Nama lengkap"
            autoCapitalize="words"
            autoComplete="name"
            editable={!update.isPending}
            onChangeText={(text) => {
              setDraft(text);
              if (update.isError) update.reset();
            }}
            onSubmitEditing={save}
            returnKeyType="done"
            style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.outline, color: theme.text }]}
            value={name}
          />
        </View>
        {isTooLong && <AccountError message="Nama maksimal 255 karakter." />}
        {update.isError && <AccountError message={message ?? authError(update.error, 'Nama belum bisa disimpan. Coba lagi.')} />}
        <AccountButton label="Simpan perubahan" variant="primary" disabled={!canSave} onPress={save} />
      </ScreenContent>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  field: { gap: 8 },
  input: { minHeight: 52, fontSize: 16, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12 },
});
