import { router } from 'expo-router';

import { BlankScreen } from '@/components/blank-screen';
import { GameCover } from '@/components/game-cover';
import { MultiplicationBest } from '@/components/multiplication-best';
import { SudokuCover } from '@/components/sudoku/sudoku-cover';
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
        className="rounded-3xl active:opacity-90"
      >
        <GameCover
          title="Perkalian"
          subtitle={`${roundSize} soal acak · Angka 1–10`}
          action="Mulai latihan"
          tint="#220d22"
          image={require('../../../../assets/images/multiplication-cover.webp')}
        />
      </TapTarget>
      <MultiplicationBest />
    </BlankScreen>
  );
}
