import { roundSize, type MultiplicationRecord } from './multiplication';

const storageKey = 'jimun.multiplication.best';

// Browsers use local storage so the Expo web build does not require isolated hosting.
function readRecord(): MultiplicationRecord | null {
  const stored = globalThis.localStorage?.getItem(storageKey);
  if (!stored) return null;

  const record: Partial<MultiplicationRecord> | null = JSON.parse(stored);
  if (typeof record?.score !== 'number' || typeof record.elapsedMs !== 'number'
    || !Number.isInteger(record.score) || record.score < 0 || record.score > roundSize
    || !Number.isInteger(record.elapsedMs) || record.elapsedMs < 0) {
    return null;
  }
  return { score: record.score, elapsedMs: record.elapsedMs };
}

export async function loadBestRecord() {
  return readRecord();
}

export async function saveBestRecord(record: MultiplicationRecord) {
  const best = readRecord();
  const improves = !best || record.score > best.score
    || (record.score === best.score && record.elapsedMs < best.elapsedMs);
  if (improves) globalThis.localStorage.setItem(storageKey, JSON.stringify(record));
  return improves;
}
