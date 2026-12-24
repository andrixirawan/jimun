import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

export function ProfileAvatar({ name, uri }: { name: string; uri?: string | null }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase() || 'J';

  return (
    <View className="mb-3 size-[82px] items-center justify-center overflow-hidden rounded-full bg-selection" accessible={false}>
      <Text className="text-2xl font-bold text-accent">{initials}</Text>
      {uri && (
        <Image
          accessible={false}
          source={{ uri }}
          recyclingKey={uri}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      )}
    </View>
  );
}
