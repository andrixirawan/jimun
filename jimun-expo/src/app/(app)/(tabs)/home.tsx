import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { BlankScreen } from '@/components/blank-screen';
import { MultiplicationBest } from '@/components/multiplication-best';
import { SudokuCover } from '@/components/sudoku/sudoku-cover';
import { AppIcon } from '@/components/ui/app-icon';
import { TapTarget } from '@/components/ui/tap-target';
import { roundSize } from '@/lib/multiplication';

export default function HomeScreen() {
  return (
    <BlankScreen>
      <TapTarget
        accessibilityLabel="Main Sudoku"
        accessibilityHint="Teka-teki angka 9 kali 9"
        onPress={() => router.push('/sudoku')}
        className="rounded-3xl active:opacity-90"
      >
        <SudokuCover showAction />
      </TapTarget>
      <TapTarget
        accessibilityLabel="Mulai latihan perkalian"
        accessibilityHint={`${roundSize} soal perkalian 1 sampai 10`}
        onPress={() => router.push('/multiplication')}
        className="overflow-hidden rounded-3xl bg-game-night p-5 active:opacity-90"
      >
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          className="mb-5 min-h-24 flex-row items-center justify-center gap-2 rounded-2xl bg-game-violet p-3"
        >
          <View className="size-12 items-center justify-center rounded-xl bg-game-night/70">
            <Text className="type-heading text-white">6</Text>
          </View>
          <Text className="type-heading text-game-paper">×</Text>
          <View className="size-12 items-center justify-center rounded-xl bg-game-night/70">
            <Text className="type-heading text-white">8</Text>
          </View>
          <Text className="type-heading text-game-paper">=</Text>
          <View className="size-12 rotate-6 items-center justify-center rounded-xl bg-game-glow">
            <Text className="type-heading text-game-night">48</Text>
          </View>
        </View>
        <Text className="type-title text-white">Latihan perkalian</Text>
        <Text className="mt-1 type-detail text-game-paper">{roundSize} soal acak · Perkalian 1–10</Text>
        <View className="mt-5 min-h-12 flex-row items-center justify-between gap-3 rounded-xl bg-game-glow px-4 py-2">
          <Text className="type-label text-game-night">Mulai latihan</Text>
          <AppIcon name="arrow-right-line" size={21} color="#281654" />
        </View>
      </TapTarget>
      <MultiplicationBest />
    </BlankScreen>
  );
}
