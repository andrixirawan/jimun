import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ProfilePhotoViewer } from '@/components/profile-photo-viewer';
import { Skeleton } from '@/components/ui/skeleton';
import { TapTarget } from '@/components/ui/tap-target';

export function ProfileAvatar({ name, uri, size = 82 }: { name: string; uri?: string | null; size?: number }) {
  const [openUri, setOpenUri] = useState<string>();
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || 'J';

  const avatar = (
    <View className="shrink-0 items-center justify-center overflow-hidden rounded-full bg-selection" style={{ width: size, height: size }} aria-hidden>
      <Text className="font-bold text-accent" style={{ fontSize: Math.round(size * 0.3) }}>{initials}</Text>
      {uri && <AvatarPhoto key={uri} uri={uri} />}
    </View>
  );

  if (!uri) return avatar;

  return (
    <>
      <TapTarget accessibilityLabel={`Lihat foto profil ${name}`} className="shrink-0 rounded-full" onPress={() => setOpenUri(uri)}>
        {avatar}
      </TapTarget>
      {openUri === uri && <ProfilePhotoViewer name={name} uri={uri} onClose={() => setOpenUri(undefined)} />}
    </>
  );
}

function AvatarPhoto({ uri }: { uri: string }) {
  const [loading, setLoading] = useState(true);
  return (
    <>
      <Image
        accessible={false}
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        onDisplay={() => setLoading(false)}
        onError={() => setLoading(false)}
      />
      {loading && <Skeleton className="absolute inset-0 rounded-full" />}
    </>
  );
}
