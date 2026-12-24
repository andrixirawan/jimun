import { router } from 'expo-router';
import { type ComponentRef, useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountButton } from '@/components/account-page';
import { IconButton } from '@/components/ui/tap-target';

export default function MultiplicationScreen() {
  const insets = useSafeAreaInsets();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [question, setQuestion] = useState(() => Math.floor(Math.random() * 100));
  const [answer, setAnswer] = useState('');
  const [correct, setCorrect] = useState(0);
  const [incorrect, setIncorrect] = useState(false);
  const left = Math.floor(question / 10) + 1;
  const right = question % 10 + 1;

  function checkAnswer() {
    if (!answer) return;

    const matches = Number(answer) === left * right;
    setIncorrect(!matches);
    setAnswer('');
    if (matches) {
      // A nonzero offset picks a new pair without repeating the current question.
      setQuestion((question + 1 + Math.floor(Math.random() * 99)) % 100);
      setCorrect(correct + 1);
    }
    input.current?.focus();
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-canvas"
      behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
      style={{ paddingTop: insets.top }}
    >
      <View className="z-10 self-start px-3">
        <IconButton
          label="Keluar dari latihan"
          icon="close-line"
          onPress={() => router.canGoBack() ? router.back() : router.replace('/home')}
        />
      </View>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="always"
        contentContainerClassName="grow items-center justify-center px-5 pt-3"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        <View className="w-full max-w-[360px] gap-3">
          <Text accessibilityRole="header" className="text-center type-label text-muted">Latihan perkalian</Text>
          <Text
            accessibilityLabel={`Berapa ${left} kali ${right}?`}
            className="text-center text-[48px] font-bold text-ink"
          >
            {left} × {right} = ?
          </Text>
          <TextInput
            ref={input}
            autoFocus
            inputMode="numeric"
            returnKeyType="next"
            submitBehavior="submit"
            blurOnSubmit={process.env.EXPO_OS === 'web' ? false : undefined}
            underlineColorAndroid="transparent"
            accessibilityLabel="Jawaban"
            placeholder="Jawaban"
            placeholderTextColorClassName="accent-muted"
            selectionColorClassName="accent-accent"
            maxLength={3}
            value={answer}
            onChangeText={(text) => {
              setAnswer(text.replace(/[^0-9]/g, ''));
              setIncorrect(false);
            }}
            onSubmitEditing={checkAnswer}
            className={`min-h-16 rounded-2xl border-2 bg-surface px-4 text-center text-3xl font-semibold text-ink ${incorrect ? 'border-danger' : 'border-accent'}`}
          />
          <AccountButton label="Cek jawaban" variant="primary" disabled={!answer} onPress={checkAnswer} />
          <Text accessibilityLiveRegion="polite" className={`text-center type-detail ${incorrect ? 'text-danger' : 'text-muted'}`}>
            {incorrect ? 'Belum tepat. Coba lagi.' : `${correct} jawaban benar`}
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
