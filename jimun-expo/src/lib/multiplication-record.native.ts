import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { MultiplicationRecord } from './multiplication';

let database: Promise<SQLiteDatabase> | undefined;

async function openRecordDatabase() {
  const db = await openDatabaseAsync('multiplication.db');
  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS best_record (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        score INTEGER NOT NULL,
        elapsed_ms INTEGER NOT NULL
      )
    `);
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

function getDatabase() {
  return database ??= openRecordDatabase().catch((error) => {
    database = undefined;
    throw error;
  });
}

export async function loadBestRecord() {
  const db = await getDatabase();
  return db.getFirstAsync<MultiplicationRecord>(
    'SELECT score, elapsed_ms AS elapsedMs FROM best_record WHERE id = 1',
  );
}

export async function saveBestRecord({ score, elapsedMs }: MultiplicationRecord) {
  const db = await getDatabase();
  const result = await db.runAsync(`
    INSERT INTO best_record (id, score, elapsed_ms) VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET score = excluded.score, elapsed_ms = excluded.elapsed_ms
    WHERE excluded.score > best_record.score
      OR (excluded.score = best_record.score AND excluded.elapsed_ms < best_record.elapsed_ms)
  `, score, elapsedMs);
  return result.changes > 0;
}
