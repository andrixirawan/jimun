import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/app-icon';

export function SudokuCover({ showAction = false }: { showAction?: boolean }) {
  return (
    <View className="min-h-[190px] justify-end overflow-hidden rounded-3xl bg-[#102419] px-5 py-5">
      <Image
        accessible={false}
        source={require('../../../assets/images/sudoku-cover.webp')}
        contentFit="cover"
        contentPosition="right center"
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['#08170f', '#08170fbf', '#08170f0a']}
        locations={[0, 0.43, 1]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <Text accessibilityRole="header" className="text-[36px] font-bold tracking-tight text-[#fff7df]">
        Sudoku
      </Text>
      <Text className="type-detail text-[#e9dfc6]">Teka-teki angka 9 × 9</Text>
      {showAction && (
        <View className="mt-3 flex-row items-center gap-2">
          <Text className="type-label text-[#ffda85]">Main Sudoku</Text>
          <AppIcon name="arrow-right-line" color="#ffda85" size={18} />
        </View>
      )}
    </View>
  );
}
