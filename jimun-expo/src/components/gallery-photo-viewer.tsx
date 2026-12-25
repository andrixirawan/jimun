import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, Modal, Text, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountError } from '@/components/account-page';
import { Skeleton } from '@/components/ui/skeleton';
import { AppIcon } from '@/components/ui/app-icon';
import { IconButton, TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import type { JimunPhoto } from '@/lib/jimun-downloads';

function limitedOffset(offset: number, imageSize: number, frameSize: number, scale: number) {
  'worklet';
  const limit = Math.max(0, (imageSize * scale - frameSize) / 2);
  return Math.max(-limit, Math.min(limit, offset));
}

export function GalleryPhotoViewer({ photo, busy, error, onClose, onDelete }: {
  photo: JimunPhoto;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onDelete: () => void;
}) {
  const theme = useTheme();
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [natural, setNatural] = useState<{ width: number; height: number }>();
  const [failed, setFailed] = useState(false);
  const scale = useSharedValue(1);
  const pinchStart = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const fit = natural ? Math.min(frame.width / natural.width, frame.height / natural.height) : 0;
  const width = natural ? natural.width * fit : frame.width;
  const height = natural ? natural.height * fit : frame.height;
  const canZoom = Boolean(fit && !failed);

  function zoom(value: number) {
    'worklet';
    const next = Math.max(1, Math.min(4, value));
    scale.set(next);
    x.set(limitedOffset(x.get(), width, frame.width, next));
    y.set(limitedOffset(y.get(), height, frame.height, next));
  }

  const pinch = usePinchGesture({
    enabled: canZoom,
    onActivate: () => pinchStart.set(scale.get()),
    onUpdate: (event) => zoom(pinchStart.get() * event.scale),
  });
  const pan = usePanGesture({
    enabled: canZoom,
    maxPointers: 1,
    onUpdate: (event) => {
      x.set(limitedOffset(x.get() + event.changeX, width, frame.width, scale.get()));
      y.set(limitedOffset(y.get() + event.changeY, height, frame.height, scale.get()));
    },
  });
  const gestures = useSimultaneousGestures(pinch, pan);
  const transform = useAnimatedStyle(() => ({
    transform: [
      { translateX: limitedOffset(x.get(), width, frame.width, scale.get()) },
      { translateY: limitedOffset(y.get(), height, frame.height, scale.get()) },
      { scale: scale.get() },
    ],
  }));

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.surface }}>
          <View className="min-h-14 flex-row items-center gap-2 px-3">
            <IconButton label="Tutup foto" icon="close-line" onPress={onClose} />
            <Text accessibilityRole="header" numberOfLines={1} className="flex-1 type-label text-ink">{photo.name}</Text>
          </View>
          <GestureDetector gesture={gestures}>
            <View
              className="flex-1 items-center justify-center overflow-hidden bg-black"
              onLayout={({ nativeEvent: { layout } }) => setFrame({ width: layout.width, height: layout.height })}
            >
              <Animated.View style={[{ width, height }, transform]}>
                <Image
                  accessible
                  accessibilityLabel={photo.name}
                  source={{ uri: photo.uri }}
                  contentFit="contain"
                  style={{ width: '100%', height: '100%' }}
                  onLoad={({ source }) => setNatural({ width: source.width, height: source.height })}
                  onError={() => setFailed(true)}
                />
              </Animated.View>
              {!natural && !failed && <Skeleton label="Memuat foto" className="absolute size-32 rounded-2xl" />}
              {failed && <View className="absolute px-4"><AccountError message="Foto tidak bisa dibuka." /></View>}
            </View>
          </GestureDetector>
          <View className="gap-2 px-4 py-3">
            {error && <AccountError message={error} />}
            <View className="flex-row items-center gap-2">
              <TapTarget accessibilityLabel="Perkecil foto" disabled={!canZoom} onPress={() => zoom(scale.get() / 1.5)} className="size-12 items-center justify-center rounded-xl bg-selection active:opacity-75 disabled:opacity-50">
                <AppIcon name="zoom-out-line" size={23} color={theme.accent} />
              </TapTarget>
              <TapTarget accessibilityLabel="Perbesar foto" disabled={!canZoom} onPress={() => zoom(scale.get() * 1.5)} className="size-12 items-center justify-center rounded-xl bg-selection active:opacity-75 disabled:opacity-50">
                <AppIcon name="zoom-in-line" size={23} color={theme.accent} />
              </TapTarget>
              <TapTarget
                accessibilityState={{ busy, disabled: busy }}
                disabled={busy}
                onPress={() => Alert.alert('Hapus foto?', 'Foto ini akan dihapus dari folder JIMUN.', [
                  { text: 'Batal', style: 'cancel' },
                  { text: 'Hapus', style: 'destructive', onPress: onDelete },
                ])}
                className="ml-auto min-h-12 flex-row items-center gap-2 rounded-xl bg-danger-bg px-4 active:opacity-75 disabled:opacity-50"
              >
                {busy ? <Skeleton className="size-4 rounded-full" /> : <AppIcon name="delete-bin-6-line" color={theme.errorText} size={19} />}
                <Text className="type-label text-danger">Hapus</Text>
              </TapTarget>
            </View>
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}
