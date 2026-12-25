import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/account-page';
import { GameCover } from '@/components/game-cover';
import { MultiplicationBest } from '@/components/multiplication-best';
import { AppIcon } from '@/components/ui/app-icon';
import { IconButton, TapTarget } from '@/components/ui/tap-target';
import { useTheme } from '@/hooks/use-theme';
import { bestRecordKey, formatRoundTime, makeQuestions, roundSize, type MultiplicationRecord } from '@/lib/multiplication';
import { saveBestRecord } from '@/lib/multiplication-record';

function RoundTimer({ startedAt }: { startedAt: number }) {
  const theme = useTheme();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setElapsed(performance.now() - startedAt), 250);
    return () => clearInterval(interval);
  }, [startedAt]);

  const time = formatRoundTime(elapsed);
  return (
    <View accessible accessibilityLabel={`Waktu ${time}`} className="flex-row items-center gap-1.5 rounded-full bg-selection px-3 py-1.5">
      <AppIcon name="time-line" color={theme.accent} size={16} />
      <Text className="type-label tabular-nums text-accent">{time}</Text>
    </View>
  );
}

function MultiplicationRound({ onFinish }: { onFinish: (record: MultiplicationRecord) => void }) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const submitted = useRef(false);
  const [startedAt] = useState(() => performance.now());
  const [questions] = useState(makeQuestions);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [answer, setAnswer] = useState('');
  const [missed, setMissed] = useState(false);
  const { left, right } = questions[index];

  function checkAnswer() {
    if (!answer || submitted.current) return;
    submitted.current = true;
    setAnswer('');

    if (Number(answer) !== left * right) {
      setMissed(true);
      input.current?.focus();
      return;
    }

    const nextScore = score + (missed ? 0 : 1);
    if (index + 1 === roundSize) {
      onFinish({ score: nextScore, elapsedMs: Math.floor((performance.now() - startedAt) / 10) * 10 });
      return;
    }

    setMissed(false);
    setScore(nextScore);
    setIndex(index + 1);
    input.current?.focus();
  }

  return (
    <View className="w-full max-w-[420px] gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="gap-0.5">
          <Text className="type-label tabular-nums text-ink">Soal {index + 1} dari {roundSize}</Text>
          <Text className="type-caption tabular-nums text-muted">{score} poin</Text>
        </View>
        <RoundTimer startedAt={startedAt} />
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Progres latihan"
        accessibilityValue={{ min: 0, max: roundSize, now: index }}
        className="h-1.5 overflow-hidden rounded-full bg-selection"
      >
        <View className="h-full rounded-full bg-accent" style={{ width: `${index / roundSize * 100}%` }} />
      </View>

      <View className="min-h-28 items-center justify-center rounded-3xl bg-game-night px-3 py-3">
        <Text
          accessibilityRole="header"
          accessibilityLabel={`Berapa ${left} kali ${right}?`}
          adjustsFontSizeToFit
          numberOfLines={1}
          className="type-game-equation text-white"
        >
          {left}<Text className="text-game-glow"> × </Text>{right}
        </Text>
      </View>

      <View className="flex-row items-stretch gap-2">
        <TextInput
          ref={input}
          autoFocus
          inputMode="numeric"
          returnKeyType="next"
          submitBehavior="submit"
          blurOnSubmit={process.env.EXPO_OS === 'web' ? false : undefined}
          underlineColorAndroid="transparent"
          accessibilityLabel={`Jawaban untuk ${left} kali ${right}`}
          placeholder="Jawaban"
          placeholderTextColorClassName="accent-muted"
          selectionColorClassName="accent-accent"
          maxLength={3}
          value={answer}
          onChangeText={(text) => {
            submitted.current = false;
            setAnswer(text.replace(/[^0-9]/g, ''));
          }}
          onSubmitEditing={checkAnswer}
          className={`min-h-16 min-w-0 flex-1 rounded-2xl border-2 bg-surface px-2 py-2 text-center text-2xl font-bold tabular-nums text-ink ${missed ? 'border-danger' : 'border-accent'}`}
        />
        <TapTarget
          accessibilityLabel="Cek jawaban"
          accessibilityState={{ disabled: !answer }}
          disabled={!answer}
          onPress={checkAnswer}
          className="min-w-20 items-center justify-center rounded-2xl bg-game-night px-3 active:opacity-80 disabled:opacity-45"
        >
          <Text className="type-label text-game-glow">Jawab</Text>
        </TapTarget>
      </View>

      <Text accessibilityLiveRegion="polite" className={`type-detail ${missed ? 'text-danger' : 'text-muted'}`}>
        {missed ? 'Belum tepat. Coba lagi.' : 'Benar pada percobaan pertama dapat 1 poin.'}
      </Text>
    </View>
  );
}

export default function MultiplicationScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [started, setStarted] = useState(false);
  const [result, setResult] = useState<MultiplicationRecord>();
  const record = useMutation({
    mutationFn: saveBestRecord,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: bestRecordKey });
    },
  });

  function finishRound(completed: MultiplicationRecord) {
    Keyboard.dismiss();
    setResult(completed);
    record.mutate(completed);
  }

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-canvas"
      behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
      style={{ paddingTop: insets.top }}
    >
      <View className="z-10 self-start px-3">
        <IconButton label="Keluar dari latihan" icon="close-line" onPress={leave} />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="always"
        contentContainerClassName="grow items-center justify-center px-5 pt-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        {result ? (
          <View className="w-full max-w-[420px] gap-3">
            <View className="gap-4 rounded-3xl bg-game-night p-5">
              <Text accessibilityRole="header" className="type-title text-white">
                {record.data ? 'Rekor baru!' : 'Ronde selesai'}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                <View className="min-w-24 flex-1 gap-1 rounded-xl bg-game-violet p-3">
                  <Text className="type-caption text-game-paper">Skor</Text>
                  <Text className="type-heading tabular-nums text-game-glow">{result.score}/{roundSize}</Text>
                </View>
                <View className="min-w-24 flex-1 gap-1 rounded-xl bg-game-violet p-3">
                  <Text className="type-caption text-game-paper">Waktu</Text>
                  <Text className="type-heading tabular-nums text-white">{formatRoundTime(result.elapsedMs, true)}</Text>
                </View>
              </View>
            </View>
            <MultiplicationBest />
            {record.isPending && <Text className="type-detail text-muted">Mengecek rekor…</Text>}
            {record.isError && (
              <View className="gap-2">
                <Text accessibilityRole="alert" className="type-detail text-danger">Hasil belum bisa disimpan.</Text>
                <AccountButton label="Coba simpan lagi" onPress={() => record.mutate(result)} />
              </View>
            )}
            <AccountButton
              label="Main lagi"
              icon="play-fill"
              variant="primary"
              disabled={record.isPending}
              onPress={() => {
                record.reset();
                setResult(undefined);
              }}
            />
            <AccountButton label="Ke Beranda" variant="text" onPress={leave} />
          </View>
        ) : started ? (
          <MultiplicationRound onFinish={finishRound} />
        ) : (
          <View className="w-full max-w-[420px] gap-3">
            <GameCover
              title="Perkalian"
              subtitle={`${roundSize} soal acak · Angka 1–10`}
              tint="#071c58"
              image={require('../../assets/images/multiplication-cover.webp')}
            />
            <AccountButton label="Mulai latihan" icon="play-fill" variant="primary" onPress={() => setStarted(true)} />
            <MultiplicationBest />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
