import { GameCover } from '@/components/game-cover';

export function SudokuCover({ showAction = false }: { showAction?: boolean }) {
  return (
    <GameCover
      title="Sudoku"
      subtitle="Teka-teki angka 9 × 9"
      action={showAction ? 'Main Sudoku' : undefined}
      tint="#08170f"
      image={require('../../../assets/images/sudoku-cover.webp')}
    />
  );
}
