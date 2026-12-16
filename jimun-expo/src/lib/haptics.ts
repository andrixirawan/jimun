import * as Haptics from 'expo-haptics';

export function tapFeedback() {
  const feedback = process.env.EXPO_OS === 'android'
    ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick)
    : process.env.EXPO_OS === 'ios' ? Haptics.selectionAsync() : undefined;
  void feedback?.catch(() => undefined);
}
