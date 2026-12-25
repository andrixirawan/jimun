export const sudokuLevels = {
  easy: { label: 'Mudah', clues: 42 },
  medium: { label: 'Sedang', clues: 34 },
  hard: { label: 'Sulit', clues: 27 },
} as const;

export type SudokuLevel = keyof typeof sudokuLevels;
export const sudokuDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const sudokuPenalties = { mistake: 5, hint: 30 } as const;
export const sudokuHintLimit = 3;
export const sudokuRankLimit = 10;

export type SudokuPuzzle = { givens: number[]; solution: number[] };
export type SudokuRecord = {
  id: string;
  level: SudokuLevel;
  player: string;
  elapsedMs: number;
  mistakes: number;
  hints: number;
  rankMs: number;
  finishedAt: number;
};

export function sudokuRankTime(elapsedMs: number, mistakes: number, hints: number) {
  return elapsedMs + 1000 * (mistakes * sudokuPenalties.mistake + hints * sudokuPenalties.hint);
}

export function compareSudokuRecords(a: SudokuRecord, b: SudokuRecord) {
  return a.rankMs - b.rankMs || a.elapsedMs - b.elapsedMs
    || a.finishedAt - b.finishedAt || a.id.localeCompare(b.id);
}

function shuffled<T>(items: readonly T[]) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export const sudokuCells = Array.from({ length: 81 }, (_, index) => {
  const row = Math.floor(index / 9);
  const column = index % 9;
  return { index, row, column, box: Math.floor(row / 3) * 3 + Math.floor(column / 3) };
});

export function shareSudokuUnit(first: number, second: number) {
  const a = sudokuCells[first];
  const b = sudokuCells[second];
  return a.row === b.row || a.column === b.column || a.box === b.box;
}

// Stop at two solutions. Choose the most constrained empty cell to keep generation fast.
function hasUniqueSolution(board: number[]) {
  const rows = Array(9).fill(0) as number[];
  const columns = [...rows];
  const boxes = [...rows];
  const empty = sudokuCells.filter(({ index, row, column, box }) => {
    const value = board[index];
    if (!value) return true;
    const bit = 1 << (value - 1);
    rows[row] |= bit;
    columns[column] |= bit;
    boxes[box] |= bit;
    return false;
  });

  function search(remaining: number): number {
    if (!remaining) return 1;
    let chosen = 0;
    let options = 0;
    let fewest = 10;
    for (let index = 0; index < remaining; index++) {
      const { row, column, box } = empty[index];
      const available = 0x1ff & ~(rows[row] | columns[column] | boxes[box]);
      let count = 0;
      for (let bits = available; bits; bits &= bits - 1) count++;
      if (!count) return 0;
      if (count < fewest) {
        chosen = index;
        options = available;
        fewest = count;
        if (count === 1) break;
      }
    }

    const last = remaining - 1;
    const { row, column, box } = empty[chosen];
    [empty[chosen], empty[last]] = [empty[last], empty[chosen]];
    let solutions = 0;
    while (options && solutions < 2) {
      const bit = options & -options;
      options ^= bit;
      rows[row] |= bit;
      columns[column] |= bit;
      boxes[box] |= bit;
      solutions += search(last);
      rows[row] ^= bit;
      columns[column] ^= bit;
      boxes[box] ^= bit;
    }
    [empty[chosen], empty[last]] = [empty[last], empty[chosen]];
    return solutions;
  }

  return search(empty.length) === 1;
}

function shuffledAxis() {
  return shuffled([0, 3, 6]).flatMap((start) => shuffled([start, start + 1, start + 2]));
}

export function makeSudoku(level: SudokuLevel): SudokuPuzzle {
  const target = sudokuLevels[level].clues;
  let best!: SudokuPuzzle;
  let fewest = 82;

  for (let attempt = 0; attempt < 3; attempt++) {
    const digits = shuffled(sudokuDigits);
    const columns = shuffledAxis();
    const solution = shuffledAxis().flatMap((row) =>
      columns.map((column) => digits[(row * 3 + Math.floor(row / 3) + column) % 9]),
    );
    const givens: number[] = [...solution];
    let clues = givens.length;
    for (const { index } of shuffled(sudokuCells)) {
      givens[index] = 0;
      if (hasUniqueSolution(givens)) {
        clues--;
        if (clues === target) return { givens, solution };
      } else {
        givens[index] = solution[index];
      }
    }
    if (clues < fewest) {
      best = { givens, solution };
      fewest = clues;
    }
  }
  return best;
}

export type SudokuEntry = { value: number; notes: number };
export type SudokuEntries = SudokuEntry[];

export function initialSudokuEntries({ givens }: SudokuPuzzle): SudokuEntries {
  return givens.map((value) => ({ value, notes: 0 }));
}

export function editSudokuEntries(
  entries: SudokuEntries,
  puzzle: SudokuPuzzle,
  index: number,
  digit: number,
  pencil: boolean,
): SudokuEntries {
  const entry = entries[index];
  if (puzzle.givens[index] || (pencil && entry.value)) return entries;

  const next = pencil
    ? { value: 0, notes: entry.notes ^ (1 << (digit - 1)) }
    : { value: digit, notes: 0 };
  if (next.value === entry.value && next.notes === entry.notes) return entries;

  return entries.map((cell, other) => {
    if (other === index) return next;
    if (digit !== 0 && !pencil && digit === puzzle.solution[index] && shareSudokuUnit(index, other)) {
      const notes = cell.notes & ~(1 << (digit - 1));
      if (notes !== cell.notes) return { ...cell, notes };
    }
    return cell;
  });
}
