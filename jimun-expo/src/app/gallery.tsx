import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton, AccountError } from '@/components/account-page';
import { GalleryPhotoViewer } from '@/components/gallery-photo-viewer';
import { Skeleton } from '@/components/ui/skeleton';
import { TapTarget } from '@/components/ui/tap-target';
import { chooseJimunFolder, deleteJimunPhoto, jimunPhotosKey, loadJimunPhotos, type JimunPhoto } from '@/lib/jimun-downloads';

export default function GalleryScreen() {
  if (process.env.EXPO_OS === 'web') {
    return <View className="p-5"><AccountError message="Akses folder Galeri tersedia di Android dan iOS." /></View>;
  }
  return <Gallery />;
}

function Gallery() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<JimunPhoto>();
  const photos = useQuery({ queryKey: jimunPhotosKey, queryFn: loadJimunPhotos, networkMode: 'always', retry: false });
  const choose = useMutation({
    mutationFn: chooseJimunFolder,
    onSuccess: async (changed) => {
      if (changed) await queryClient.invalidateQueries({ queryKey: jimunPhotosKey });
    },
    networkMode: 'always',
  });
  const remove = useMutation({
    mutationFn: deleteJimunPhoto,
    onSuccess: async (_, uri) => {
      await queryClient.cancelQueries({ queryKey: jimunPhotosKey });
      queryClient.setQueryData<JimunPhoto[] | null>(jimunPhotosKey, (previous) => previous?.filter((photo) => photo.uri !== uri) ?? previous);
      setSelected(undefined);
      await queryClient.invalidateQueries({ queryKey: jimunPhotosKey });
    },
    networkMode: 'always',
  });
  const unlinked = photos.isSuccess && photos.data === null;
  const empty = photos.data?.length === 0;

  return (
    <View className="flex-1 bg-canvas">
      <View className="gap-3 px-4 pb-2 pt-4">
        <AccountButton label="Buka kamera" icon="camera-3-line" variant="primary" disabled={choose.isPending} onPress={() => router.push('/gallery-camera')} />
        {(unlinked || photos.isError || choose.isError) && (
          <AccountButton label="Pilih folder JIMUN" icon="gallery-line" busy={choose.isPending} onPress={() => choose.mutate()} />
        )}
        {choose.isError && <AccountError message={choose.error.message} />}
        {photos.isError && <AccountError message="Foto belum bisa dimuat dari folder JIMUN." />}
      </View>
      {photos.isPending ? (
        <View className="flex-row gap-2 px-4 pt-2">
          <Skeleton label="Memuat foto" className="aspect-square flex-1 rounded-xl" />
          <Skeleton className="aspect-square flex-1 rounded-xl" />
          <Skeleton className="aspect-square flex-1 rounded-xl" />
        </View>
      ) : unlinked ? (
        <Text className="px-4 pt-2 type-detail text-muted">
          {process.env.EXPO_OS === 'android'
            ? 'Buka Download dan pilih subfolder JIMUN.'
            : 'Di Files, pilih Downloads atau subfolder JIMUN di dalamnya.'}
        </Text>
      ) : (
        <FlatList
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          data={photos.data ?? []}
          numColumns={3}
          keyExtractor={(item) => item.uri}
          refreshing={photos.isRefetching}
          onRefresh={() => void photos.refetch()}
          contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 4, paddingBottom: insets.bottom + 12 }}
          ListEmptyComponent={empty ? <Text className="px-2 pt-2 type-detail text-muted">Folder JIMUN belum berisi foto.</Text> : undefined}
          renderItem={({ item }) => (
            <View className="w-1/3 p-1">
              <TapTarget
                accessibilityLabel={`Lihat ${item.name}`}
                className="aspect-square overflow-hidden rounded-xl bg-selection active:opacity-75"
                onPress={() => {
                  remove.reset();
                  setSelected(item);
                }}
              >
                <Image source={{ uri: item.uri }} accessible={false} contentFit="cover" recyclingKey={item.uri} style={StyleSheet.absoluteFill} />
              </TapTarget>
            </View>
          )}
        />
      )}
      {selected && (
        <GalleryPhotoViewer
          key={selected.uri}
          photo={selected}
          busy={remove.isPending}
          error={remove.error?.message}
          onDelete={() => remove.mutate(selected.uri)}
          onClose={() => { if (!remove.isPending) setSelected(undefined); }}
        />
      )}
    </View>
  );
}
