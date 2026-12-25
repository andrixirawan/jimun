import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { AppIcon } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import { formatRoundTime } from '@/lib/multiplication';
import { sudokuLevels, sudokuPenalties, type SudokuLevel } from '@/lib/sudoku';
import { loadSudokuRanks } from '@/lib/sudoku-record';

const levels = Object.keys(sudokuLevels) as SudokuLevel[];

export const sudokuRankKey = (level: SudokuLevel) => ['sudoku', 'rank', level] as const;

export function SudokuLevelPicker({ level, onChange }: {
  level: SudokuLevel;
  onChange: (level: SudokuLevel) => void;
}) {
  return (
    <View className="flex-row gap-2">
      {levels.map((option) => (
        <TapTarget
          key={option}
          accessibilityState={{ selected: option === level }}
          onPress={() => onChange(option)}
          className={`min-h-12 flex-1 items-center justify-center rounded-xl border px-1.5 py-2 active:opacity-70 ${option === level ? 'border-accent bg-selection' : 'border-line bg-surface'}`}
        >
          <Text className={`type-label ${option === level ? 'text-accent' : 'text-ink'}`}>
            {sudokuLevels[option].label}
          </Text>
        </TapTarget>
      ))}
    </View>
  );
}

export function SudokuRanks({ level, currentId }: { level: SudokuLevel; currentId?: string }) {
  const theme = useTheme();
  const ranks = useQuery({
    queryKey: sudokuRankKey(level),
    queryFn: () => loadSudokuRanks(level),
    networkMode: 'always',
  });

  return (
    <View className="gap-3 rounded-2xl border border-line bg-surface p-4">
      <View className="flex-row items-center gap-2">
        <AppIcon name="trophy-line" size={22} color={theme.accent} />
        <Text accessibilityRole="header" className="shrink type-heading text-ink">Peringkat perangkat</Text>
      </View>
      <Text className="type-detail text-muted">
        Semua akun di perangkat ini berbagi 10 waktu terbaik per tingkat.
        Setiap kesalahan menambah {sudokuPenalties.mistake} dtk dan setiap petunjuk menambah {sudokuPenalties.hint} dtk.
      </Text>
      {ranks.isPending && (
        <>
          <Skeleton label="Memuat peringkat" className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </>
      )}
      {ranks.isError && (
        <>
          <AccountError message="Peringkat belum bisa dimuat." />
          <AccountButton label="Muat ulang" onPress={() => void ranks.refetch()} />
        </>
      )}
      {ranks.data?.length === 0 && (
        <Text className="rounded-xl bg-canvas p-3 type-detail text-muted">
          Selesaikan Sudoku tingkat {sudokuLevels[level].label.toLowerCase()} untuk mencatat waktu pertama.
        </Text>
      )}
      {ranks.data?.map((record, index) => (
        <View
          key={record.id}
          accessible
          accessibilityLabel={`Peringkat ${index + 1}, ${record.player}, waktu peringkat ${formatRoundTime(record.rankMs, true)}`}
          className={`min-h-12 flex-row items-center gap-3 rounded-xl px-3 py-2 ${record.id === currentId ? 'bg-selection' : 'bg-canvas'}`}
        >
          <Text className="w-6 text-center type-label tabular-nums text-accent">{index + 1}</Text>
          <Text numberOfLines={1} className="flex-1 type-label text-ink">{record.player}</Text>
          <Text className="type-label tabular-nums text-ink">{formatRoundTime(record.rankMs, true)}</Text>
        </View>
      ))}
    </View>
  );
}
