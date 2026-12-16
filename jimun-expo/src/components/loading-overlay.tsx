import { ActivityIndicator, Text, View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';

export function LoadingOverlay({ label, startup = false }: { label: string; startup?: boolean }) {
  return (
    <View
      accessibilityViewIsModal
      onStartShouldSetResponder={() => true}
      className={`absolute inset-0 z-10 items-center justify-center p-6 ${startup ? 'bg-surface' : 'bg-[#171128]/60'}`}
    >
      <View className="items-center gap-4 rounded-[22px] bg-surface px-7 py-5">
        {startup && <BrandMark size={94} />}
        <ActivityIndicator colorClassName="accent-accent" />
        <Text accessibilityRole="progressbar" accessibilityLiveRegion="polite" className="text-sm font-semibold text-ink">
          {label}
        </Text>
      </View>
    </View>
  );
}
