import { compareSudokuRecords, sudokuRankLimit, type SudokuLevel, type SudokuRecord } from './sudoku';

// Match the existing web game's local storage so browser hosting needs no SQLite headers.
function storageKey(level: SudokuLevel) {
  return `jimun.sudoku.ranks.${level}`;
}

function readRecords(level: SudokuLevel): SudokuRecord[] {
  const stored = globalThis.localStorage?.getItem(storageKey(level));
  return stored ? JSON.parse(stored) : [];
}

export async function loadSudokuRanks(level: SudokuLevel) {
  return readRecords(level).sort(compareSudokuRecords).slice(0, sudokuRankLimit);
}

export async function saveSudokuRecord(record: SudokuRecord) {
  const records = readRecords(record.level);
  if (records.some(({ id }) => id === record.id)) return;
  records.push(record);
  globalThis.localStorage.setItem(storageKey(record.level), JSON.stringify(records.sort(compareSudokuRecords).slice(0, sudokuRankLimit)));
}
