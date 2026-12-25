import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';

import { AccountButton } from '@/components/account-page';
import { SudokuBoard } from '@/components/sudoku/sudoku-board';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import { formatRoundTime } from '@/lib/multiplication';
import {
  editSudokuEntries, initialSudokuEntries, sudokuDigits, sudokuHintLimit, sudokuLevels, sudokuPenalties,
  type SudokuEntries, type SudokuLevel, type SudokuPuzzle,
} from '@/lib/sudoku';

export type SudokuRoundResult = { elapsedMs: number; mistakes: number; hints: number };

type RoundClock = { elapsedMs: number; runningSince: number | null };

function elapsed({ elapsedMs, runningSince }: RoundClock, now: number) {
  return elapsedMs + (runningSince === null ? 0 : Math.max(0, now - runningSince));
}

function Timer({ clock }: { clock: RoundClock }) {
  const theme = useTheme();
  const [tick, setTick] = useState(() => performance.now());

  useEffect(() => {
    if (clock.runningSince === null) return;
    const interval = setInterval(() => setTick(performance.now()), 200);
    return () => clearInterval(interval);
  }, [clock.runningSince]);

  const time = formatRoundTime(elapsed(clock, tick));
  return (
    <View accessible accessibilityLabel={`Waktu ${time}`} className="flex-row items-center gap-1.5">
      <AppIcon name="time-line" size={17} color={theme.textSecondary} />
      <Text className="type-label tabular-nums text-ink">{time}</Text>
    </View>
  );
}

function RoundAction({ icon, label, hint, enabled, selected, onPress }: {
  icon: AppIconName;
  label: string;
  hint?: string;
  enabled: boolean;
  selected?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <TapTarget
      disabled={!enabled}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !enabled, selected }}
      onPress={onPress}
      className={`min-h-[58px] flex-1 items-center justify-center gap-1 rounded-xl border px-0.5 py-2 active:opacity-70 disabled:opacity-50 ${selected ? 'border-accent bg-selection' : 'border-line bg-surface'}`}
    >
      <AppIcon name={icon} size={20} color={selected ? theme.accent : theme.text} />
      <Text className={`text-center type-caption ${selected ? 'text-accent' : 'text-ink'}`}>{label}</Text>
    </TapTarget>
  );
}

export function SudokuRound({ puzzle, level, onFinish, onExit }: {
  puzzle: SudokuPuzzle;
  level: SudokuLevel;
  onFinish: (result: SudokuRoundResult) => void;
  onExit: () => void;
}) {
  const [entries, setEntries] = useState(() => initialSudokuEntries(puzzle));
  const [selected, setSelected] = useState(() => puzzle.givens.indexOf(0));
  const [pencil, setPencil] = useState(false);
  const [history, setHistory] = useState<{ entries: SudokuEntries; index: number }[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [clock, setClock] = useState<RoundClock>(() => ({ elapsedMs: 0, runningSince: performance.now() }));
  const finished = useRef(false);
  const paused = clock.runningSince === null;

  const pause = useCallback(() => {
    const now = performance.now();
    setClock((previous) => ({ elapsedMs: elapsed(previous, now), runningSince: null }));
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') pause();
    });
    return () => subscription.remove();
  }, [pause]);

  function resume() {
    const now = performance.now();
    setClock((previous) => ({ ...previous, runningSince: now }));
  }

  function enter(digit: number, asNote = false, isHint = false) {
    if (paused || finished.current) return;

    const updated = editSudokuEntries(entries, puzzle, selected, digit, asNote);
    if (entries === updated) return;
    const wrong = !asNote && digit !== 0 && digit !== puzzle.solution[selected];
    const nextMistakes = mistakes + (wrong ? 1 : 0);
    const nextHints = hints + (isHint ? 1 : 0);
    if (!asNote && updated.every(({ value }, index) => value === puzzle.solution[index])) {
      finished.current = true;
      onFinish({ elapsedMs: Math.floor(elapsed(clock, performance.now())), mistakes: nextMistakes, hints: nextHints });
      return;
    }

    setHistory([...history, { entries, index: selected }]);
    setEntries(updated);
    setMistakes(nextMistakes);
    setHints(nextHints);
  }

  function undo() {
    const last = history.at(-1);
    if (paused || !last) return;
    setEntries(last.entries);
    setSelected(last.index);
    setHistory(history.slice(0, -1));
  }

  const clueCount = puzzle.givens.filter(Boolean).length;
  const correct = entries.filter(({ value }, index) => value === puzzle.solution[index]);
  const filled = correct.length - clueCount;
  const total = entries.length - clueCount;
  const given = puzzle.givens[selected] !== 0;
  const wrong = entries[selected].value !== 0 && entries[selected].value !== puzzle.solution[selected];

  return (
    <View className="gap-3">
      <View className="min-h-12 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-0.5">
        <View className="flex-1">
          <Text className="type-label text-ink">{sudokuLevels[level].label} · {filled}/{total} terisi</Text>
          <Text accessibilityLiveRegion="polite" className="type-caption text-muted">{mistakes} kesalahan</Text>
        </View>
        <Timer clock={clock} />
        <TapTarget
          accessibilityLabel={paused ? 'Lanjutkan permainan' : 'Jeda permainan'}
          onPress={paused ? resume : pause}
          className="size-12 items-center justify-center rounded-xl border border-line bg-surface active:opacity-70"
        >
          <PauseIcon paused={paused} />
        </TapTarget>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Kotak terisi benar"
        accessibilityValue={{ min: 0, now: filled, max: total }}
        className="h-1 overflow-hidden rounded-full bg-selection"
      >
        <View className="h-full rounded-full bg-accent" style={{ width: `${filled / total * 100}%` }} />
      </View>
      {paused ? (
        <View className="aspect-square justify-center gap-3 rounded-2xl border border-line bg-surface px-5">
          <Text accessibilityRole="header" className="text-center type-heading text-ink">Permainan dijeda</Text>
          <AccountButton label="Lanjutkan" icon="play-fill" variant="primary" onPress={resume} />
          <AccountButton label="Akhiri ronde" variant="text" onPress={onExit} />
        </View>
      ) : (
        <>
          <SudokuBoard entries={entries} puzzle={puzzle} selected={selected} onSelect={setSelected} />
          <View className="flex-row gap-1.5">
            <RoundAction icon="arrow-go-back-line" label="Urungkan" enabled={history.length > 0} onPress={undo} />
            <RoundAction icon="eraser-line" label="Hapus" enabled={!given && Boolean(entries[selected].value || entries[selected].notes)} onPress={() => enter(0)} />
            <RoundAction icon="pencil-line" label="Catatan" enabled selected={pencil} onPress={() => setPencil(!pencil)} />
            <RoundAction icon="lightbulb-flash-line" label={`Petunjuk (${sudokuHintLimit - hints})`}
              hint={`Isi kotak ini dengan benar dan tambahkan ${sudokuPenalties.hint} detik ke waktu peringkat.`}
              enabled={!given && entries[selected].value !== puzzle.solution[selected] && hints < sudokuHintLimit}
              onPress={() => enter(puzzle.solution[selected], false, true)}
            />
          </View>
          <View className="flex-row gap-1">
            {sudokuDigits.map((digit) => {
              const remaining = 9 - correct.filter(({ value }) => value === digit).length;
              const disabled = given || remaining === 0 || (pencil && entries[selected].value !== 0);
              return (
                <TapTarget
                  key={digit}
                  accessibilityLabel={`Angka ${digit}, tersisa ${remaining}`}
                  accessibilityState={{ disabled }}
                  disabled={disabled}
                  onPress={() => enter(digit, pencil)}
                  className="min-h-14 flex-1 items-center justify-center rounded-lg border border-line bg-surface active:bg-selection disabled:opacity-45"
                >
                  <Text allowFontScaling={false} className="text-xl font-bold tabular-nums text-accent">{digit}</Text>
                  <Text allowFontScaling={false} className="type-caption tabular-nums text-muted">{remaining}</Text>
                </TapTarget>
              );
            })}
          </View>
          <Text accessibilityLiveRegion="polite" className={`min-h-5 type-detail ${wrong ? 'text-danger' : 'text-muted'}`}>
            {wrong ? 'Angka belum tepat. Ganti atau hapus angka ini.'
              : given ? 'Angka awal terkunci. Pilih kotak lain.'
              : pencil ? 'Mode catatan aktif. Ketuk angka untuk menandai kandidat.'
              : 'Pilih kotak, lalu ketuk angka. Angka kecil menunjukkan sisa.'}
          </Text>
        </>
      )}
    </View>
  );
}

function PauseIcon({ paused }: { paused: boolean }) {
  const theme = useTheme();
  return <AppIcon name={paused ? 'play-fill' : 'pause-fill'} color={theme.accent} size={22} />;
}
