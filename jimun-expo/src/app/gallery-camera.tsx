import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { randomUUID } from 'expo-crypto';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import { router, useNavigation } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton, AccountError } from '@/components/account-page';
import { AppIcon } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import { jimunPhotosKey, saveJimunFile } from '@/lib/jimun-downloads';

export default function GalleryCameraScreen() {
  if (process.env.EXPO_OS === 'web') {
    return <View className="p-5"><AccountError message="Kamera Galeri tersedia di Android dan iOS." /></View>;
  }
  return <GalleryCamera />;
}

function GalleryCamera() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const focused = useIsFocused();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [ready, setReady] = useState<CameraType>();
  const [mountError, setMountError] = useState(false);
  const [photo, setPhoto] = useState<string>();
  const camera = useRef<CameraView>(null);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' && focused) void getPermission().catch(() => undefined);
    });
    return () => listener.remove();
  }, [focused, getPermission]);

  const access = useMutation({
    mutationFn: async () => {
      if (permission?.canAskAgain) await requestPermission();
      else await Linking.openSettings();
    },
    networkMode: 'always',
  });
  const capture = useMutation({
    mutationFn: async () => {
      if (ready !== facing || !camera.current) throw new Error('Kamera belum siap.');
      const picture = await camera.current.takePictureAsync({ quality: 0.82 });
      if (!picture?.uri) throw new Error('Foto belum bisa diambil.');
      return picture;
    },
    onSuccess: (picture) => {
      setPhoto(picture.uri);
      setReady(undefined);
    },
    networkMode: 'always',
  });
  const save = useMutation({
    mutationFn: async (uri: string) => {
      const date = new Date().toISOString().slice(0, 10);
      const name = `kamera-${date}-${randomUUID()}.jpg`;
      return saveJimunFile(name, 'image/jpeg', await new File(uri).bytes());
    },
    onSuccess: async (saved) => {
      if (!saved) return;
      await queryClient.invalidateQueries({ queryKey: jimunPhotosKey });
      if (navigation.isFocused()) router.dismissTo('/gallery');
    },
    networkMode: 'always',
  });

  if (!permission?.granted) {
    return (
      <View className="flex-1 justify-center gap-3 bg-canvas px-6">
        {!permission ? <Skeleton label="Checking camera permission" className="h-12 w-full rounded-xl" /> : (
          <>
            <Text accessibilityRole="header" className="type-heading text-ink">Camera access</Text>
            <Text className="type-detail text-muted">Allow camera access to take photos.</Text>
            {access.isError && <AccountError message="Couldn't open camera settings. Try again." />}
            <AccountButton label={permission.canAskAgain ? 'Allow camera access' : 'Open settings'} variant="primary" busy={access.isPending} onPress={() => access.mutate()} />
          </>
        )}
      </View>
    );
  }

  function switchCamera() {
    setReady(undefined);
    setMountError(false);
    capture.reset();
    setFacing(facing === 'back' ? 'front' : 'back');
  }

  return (
    <View className="flex-1 bg-black">
      <View className="flex-1 items-center justify-center overflow-hidden">
        {photo ? <Image source={{ uri: photo }} accessibilityLabel="Pratinjau foto hasil kamera" accessible style={StyleSheet.absoluteFill} contentFit="contain" /> : focused && (
          <CameraView
            key={facing}
            ref={camera}
            facing={facing}
            mode="picture"
            style={StyleSheet.absoluteFill}
            onCameraReady={() => setReady(facing)}
            onMountError={() => setMountError(true)}
          />
        )}
        {!photo && !mountError && ready !== facing && <Skeleton label="Menyiapkan kamera" className="h-3 w-32" />}
      </View>
      <View className="gap-3 bg-surface px-5 pt-4" style={{ paddingBottom: insets.bottom + 16 }}>
        {mountError && !photo && <AccountError message="Kamera tidak bisa dibuka. Coba ganti kamera atau buka kembali layar ini." />}
        {capture.isError && !photo && <AccountError message="Foto belum bisa diambil. Coba lagi." />}
        {save.isError && <AccountError message={save.error.message} />}
        {photo ? (
          <View className="gap-2">
            <AccountButton label="Simpan ke JIMUN" icon="download-2-line" variant="primary" busy={save.isPending} onPress={() => save.mutate(photo)} />
            <AccountButton label="Ambil ulang" variant="text" disabled={save.isPending} onPress={() => {
              save.reset();
              capture.reset();
              setPhoto(undefined);
            }} />
          </View>
        ) : (
          <View className="flex-row items-center justify-between">
            <View className="size-12" />
            <TapTarget
              accessibilityLabel="Ambil foto"
              accessibilityState={{ disabled: ready !== facing || capture.isPending || mountError, busy: capture.isPending }}
              disabled={ready !== facing || capture.isPending || mountError}
              onPress={() => capture.mutate()}
              className="size-[72px] items-center justify-center rounded-full border-2 border-accent active:bg-selection disabled:opacity-50"
            >
              {capture.isPending ? <Skeleton className="size-13 rounded-full" /> : <View className="size-13 rounded-full bg-accent" />}
            </TapTarget>
            <TapTarget
              accessibilityLabel={facing === 'back' ? 'Gunakan kamera depan' : 'Gunakan kamera belakang'}
              disabled={capture.isPending}
              onPress={switchCamera}
              className="size-12 items-center justify-center rounded-full bg-selection active:opacity-75 disabled:opacity-50"
            >
              <AppIcon name="camera-switch-line" size={23} color={theme.accent} />
            </TapTarget>
          </View>
        )}
      </View>
    </View>
  );
}
