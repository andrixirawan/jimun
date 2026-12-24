export const roundSize = 50;
export const bestRecordKey = ['multiplication', 'best'] as const;

export type MultiplicationRecord = { score: number; elapsedMs: number };

export function makeQuestions() {
  const pairs = Array.from({ length: 100 }, (_, index) => ({
    left: Math.floor(index / 10) + 1,
    right: index % 10 + 1,
  }));

  for (let index = 0; index < roundSize; index++) {
    const pick = index + Math.floor(Math.random() * (pairs.length - index));
    [pairs[index], pairs[pick]] = [pairs[pick], pairs[index]];
  }

  return pairs.slice(0, roundSize);
}

export function formatRoundTime(elapsedMs: number, showHundredths = false) {
  const seconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const clock = `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
  const hundredths = Math.floor(elapsedMs % 1000 / 10);
  return showHundredths ? `${clock}.${String(hundredths).padStart(2, '0')}` : clock;
}
