import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { sudokuRankLimit, type SudokuLevel, type SudokuRecord } from './sudoku';

let database: Promise<SQLiteDatabase> | undefined;

async function openRankDatabase() {
  const db = await openDatabaseAsync('jimun-sudoku.db');
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS sudoku_rank (
        id TEXT PRIMARY KEY NOT NULL,
        level TEXT NOT NULL CHECK (level IN ('easy', 'medium', 'hard')),
        player TEXT NOT NULL,
        elapsed_ms INTEGER NOT NULL,
        mistakes INTEGER NOT NULL,
        hints INTEGER NOT NULL,
        rank_ms INTEGER NOT NULL,
        finished_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS sudoku_rank_order
        ON sudoku_rank (level, rank_ms, elapsed_ms, finished_at, id);
    `);
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

function getDatabase() {
  // This file belongs to the app installation and is independent of the active session.
  return database ??= openRankDatabase().catch((error) => {
    database = undefined;
    throw error;
  });
}

export async function loadSudokuRanks(level: SudokuLevel) {
  const db = await getDatabase();
  return db.getAllAsync<SudokuRecord>(`
    SELECT id, level, player, elapsed_ms AS elapsedMs, mistakes, hints,
           rank_ms AS rankMs, finished_at AS finishedAt
    FROM sudoku_rank
    WHERE level = ?
    ORDER BY rank_ms, elapsed_ms, finished_at, id
    LIMIT ?
  `, level, sudokuRankLimit);
}

export async function saveSudokuRecord(record: SudokuRecord) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT INTO sudoku_rank (id, level, player, elapsed_ms, mistakes, hints, rank_ms, finished_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO NOTHING
  `, record.id, record.level, record.player, record.elapsedMs, record.mistakes,
  record.hints, record.rankMs, record.finishedAt);
}
