import { GameCover } from '@/components/game-cover';

export function SudokuCover() {
  return (
    <GameCover
      title="Sudoku"
      subtitle="Teka-teki angka 9 × 9"
      tint="#08170f"
      image={require('../../../assets/images/sudoku-cover.webp')}
    />
  );
}
