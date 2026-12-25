import { View } from 'react-native';

export function Skeleton({ className, label }: { className: string; label?: string }) {
  return (
    <View
      accessible={Boolean(label)}
      aria-hidden={!label}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label}
      pointerEvents="none"
      className={`rounded bg-line ${className}`}
    />
  );
}
