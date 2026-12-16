import * as Haptics from 'expo-haptics';

export function tapFeedback(hold = false) {
  const feedback = process.env.EXPO_OS === 'android'
    ? Haptics.performAndroidHapticsAsync(hold ? Haptics.AndroidHaptics.Long_Press : Haptics.AndroidHaptics.Virtual_Key)
    : process.env.EXPO_OS === 'ios'
      ? Haptics.impactAsync(hold ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light)
      : undefined;
  void feedback?.catch(() => undefined);
}
