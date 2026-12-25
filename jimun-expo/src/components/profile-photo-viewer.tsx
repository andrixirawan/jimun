import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountButton, AccountError } from '@/components/account-page';
import { Skeleton } from '@/components/ui/skeleton';
import { IconButton } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import { jimunPhotosKey } from '@/lib/jimun-downloads';
import { saveProfilePhoto } from '@/lib/profile-photo-download';

export function ProfilePhotoViewer({ name, uri, onClose }: { name: string; uri: string; onClose: () => void }) {
  const theme = useTheme();
  const [imageState, setImageState] = useState<'loading' | 'ready' | 'error'>('loading');
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: saveProfilePhoto,
    networkMode: 'always',
    onSuccess: () => queryClient.invalidateQueries({ queryKey: jimunPhotosKey }),
  });

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.surface }}>
        <View className="min-h-14 flex-row items-center justify-between gap-2 px-3">
          <Text accessibilityRole="header" numberOfLines={1} className="flex-1 pl-2 type-heading text-ink">Foto profil</Text>
          <IconButton label="Tutup foto profil" icon="close-line" onPress={onClose} />
        </View>
        <View className="flex-1 items-center justify-center bg-black">
          <Image
            source={{ uri }}
            accessibilityLabel={`Foto profil ${name}`}
            accessible={imageState === 'ready'}
            contentFit="contain"
            style={StyleSheet.absoluteFill}
            onDisplay={() => setImageState('ready')}
            onError={() => setImageState('error')}
          />
          {imageState === 'loading' && <Skeleton label="Memuat foto profil" className="size-36 rounded-2xl" />}
          {imageState === 'error' && (
            <View className="px-5">
              <AccountError message="Foto profil belum bisa dimuat." />
            </View>
          )}
        </View>
        {process.env.EXPO_OS !== 'web' && (
          <View className="gap-2 px-4 py-3">
            {save.isError ? <AccountError message={save.error.message} /> : (
              <Text accessibilityLiveRegion="polite" className="type-detail text-muted">
                {save.data ? 'Foto tersimpan di folder JIMUN.' : 'Foto akan disimpan di folder JIMUN.'}
              </Text>
            )}
            <AccountButton
              label="Simpan foto"
              variant="primary"
              icon="download-2-line"
              disabled={imageState !== 'ready'}
              busy={save.isPending}
              onPress={() => save.mutate(uri)}
            />
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
