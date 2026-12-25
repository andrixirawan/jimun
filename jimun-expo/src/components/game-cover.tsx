import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/app-icon';

export function GameCover({ image, tint, title, subtitle, action }: {
  image: ImageSource | number;
  tint: string;
  title: string;
  subtitle: string;
  action?: string;
}) {
  return (
    <View className="min-h-[190px] justify-end overflow-hidden rounded-3xl px-5 py-5" style={{ backgroundColor: tint }}>
      <Image accessible={false} source={image} contentFit="cover" contentPosition="right center" style={StyleSheet.absoluteFill} />
      <LinearGradient
        colors={[tint, tint + 'bf', tint + '08']}
        locations={[0, 0.48, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <Text accessibilityRole="header" className="text-[36px] font-bold tracking-tight text-[#fff7df]">{title}</Text>
      <Text className="type-detail text-[#e9dfc6]">{subtitle}</Text>
      {action && (
        <View className="mt-3 flex-row items-center gap-2">
          <Text className="type-label text-[#ffda85]">{action}</Text>
          <AppIcon name="arrow-right-line" color="#ffda85" size={18} />
        </View>
      )}
    </View>
  );
}
