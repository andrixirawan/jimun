import { useMutation, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton, AccountError } from '@/components/account-page';
import { SudokuCover } from '@/components/sudoku/sudoku-cover';
import { SudokuLevelPicker, SudokuRanks, sudokuRankKey } from '@/components/sudoku/sudoku-ranks';
import { SudokuRound, type SudokuRoundResult } from '@/components/sudoku/sudoku-round';
import { IconButton } from '@/components/ui/tap-target';
import { useCurrentUser } from '@/hooks/use-session';
import { formatRoundTime } from '@/lib/multiplication';
import { makeSudoku, sudokuLevels, sudokuRankTime, type SudokuLevel, type SudokuPuzzle, type SudokuRecord } from '@/lib/sudoku';
import { saveSudokuRecord } from '@/lib/sudoku-record';

type Screen = { name: 'menu' } | { name: 'ranks' }
  | { name: 'round'; id: string; puzzle: SudokuPuzzle }
  | { name: 'result'; record: SudokuRecord };

export default function SudokuScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const session = useCurrentUser();
  const [level, setLevel] = useState<SudokuLevel>('easy');
  const [screen, setScreen] = useState<Screen>({ name: 'menu' });
  const save = useMutation({
    mutationFn: saveSudokuRecord,
    networkMode: 'always',
    onSuccess: (_, record) => queryClient.invalidateQueries({ queryKey: sudokuRankKey(record.level) }),
  });

  function startRound() {
    save.reset();
    setScreen({ name: 'round', id: randomUUID(), puzzle: makeSudoku(level) });
  }

  function finishRound({ elapsedMs, mistakes, hints }: SudokuRoundResult) {
    if (screen.name !== 'round') return;

    const record: SudokuRecord = {
      id: screen.id,
      level,
      player: session.data?.name.trim() || 'Pemain',
      elapsedMs,
      mistakes,
      hints,
      rankMs: sudokuRankTime(elapsedMs, mistakes, hints),
      finishedAt: Date.now(),
    };
    setScreen({ name: 'result', record });
    save.mutate(record);
  }

  function goBack() {
    if (screen.name !== 'menu') setScreen({ name: 'menu' });
    else if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  return (
    <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
      <View className="min-h-12 flex-row items-center gap-2 px-3">
        {screen.name !== 'round' && <IconButton label="Kembali" icon="arrow-left-line" onPress={goBack} />}
        {screen.name !== 'menu' && (
          <Text className={`type-heading text-ink ${screen.name === 'round' ? 'pl-2' : ''}`}>Sudoku</Text>
        )}
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerClassName="grow items-center px-4 pt-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
      >
        <View className="w-full max-w-[440px] gap-4">
          {screen.name === 'menu' && (
            <>
              <SudokuCover />
              <View className="gap-2.5">
                <Text accessibilityRole="header" className="type-heading text-ink">Pilih tingkat</Text>
                <SudokuLevelPicker level={level} onChange={setLevel} />
                <Text className="type-detail text-muted">
                  Isi setiap baris, kolom, dan kotak 3 × 3 dengan angka 1–9, masing-masing satu kali.
                </Text>
              </View>
              <AccountButton label="Mulai bermain" icon="play-fill" variant="primary" onPress={startRound} />
              <AccountButton label="Lihat peringkat" icon="trophy-line" onPress={() => setScreen({ name: 'ranks' })} />
            </>
          )}
          {screen.name === 'ranks' && (
            <>
              <SudokuLevelPicker level={level} onChange={setLevel} />
              <SudokuRanks level={level} />
            </>
          )}
          {screen.name === 'round' && (
            <SudokuRound
              key={screen.id}
              puzzle={screen.puzzle}
              level={level}
              onFinish={finishRound}
              onExit={goBack}
            />
          )}
          {screen.name === 'result' && (
            <>
              <View className="gap-2 rounded-3xl bg-[#11281c] p-5">
                <Text accessibilityRole="header" className="type-title text-[#fff7df]">Sudoku selesai!</Text>
                <Text className="type-detail text-[#e2ebdd]">
                  {sudokuLevels[screen.record.level].label} · {screen.record.mistakes} kesalahan · {screen.record.hints} petunjuk
                </Text>
                <View className="mt-2 flex-row flex-wrap gap-x-6 gap-y-3">
                  <View>
                    <Text className="type-caption text-[#e2ebdd]">Waktu main</Text>
                    <Text className="type-heading tabular-nums text-[#fff7df]">{formatRoundTime(screen.record.elapsedMs, true)}</Text>
                  </View>
                  <View>
                    <Text className="type-caption text-[#e2ebdd]">Waktu peringkat</Text>
                    <Text className="type-heading tabular-nums text-[#ffda85]">{formatRoundTime(screen.record.rankMs, true)}</Text>
                  </View>
                </View>
              </View>
              {save.isPending && <Text className="type-detail text-muted">Menyimpan hasil…</Text>}
              {save.isError && (
                <>
                  <AccountError message="Hasil belum bisa disimpan." />
                  <AccountButton label="Coba simpan lagi" onPress={() => save.mutate(screen.record)} />
                </>
              )}
              <AccountButton label="Main lagi" icon="play-fill" variant="primary" disabled={save.isPending} onPress={startRound} />
              <AccountButton label="Pilih tingkat lain" variant="text" onPress={goBack} />
              <SudokuRanks level={screen.record.level} currentId={screen.record.id} />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
