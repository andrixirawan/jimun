import { ActivityIndicator, Text, View } from 'react-native';

import { BrandMark } from '@/components/brand-mark';
import { Skeleton } from '@/components/ui/skeleton';

export function LoadingOverlay({ label, startup = false }: { label: string; startup?: boolean }) {
  return (
    <View
      accessibilityViewIsModal
      onStartShouldSetResponder={() => true}
      className={`absolute inset-0 z-10 items-center justify-center p-6 ${startup ? 'bg-surface' : 'bg-[#171128]/60'}`}
    >
      <View className="items-center gap-4 rounded-[22px] bg-surface px-7 py-5">
        {startup && <BrandMark size={94} />}
        {startup ? <Skeleton className="h-3 w-32" /> : <ActivityIndicator colorClassName="accent-accent" />}
        <Text accessibilityRole="progressbar" accessibilityLiveRegion="polite" className="type-label text-ink">
          {label}
        </Text>
      </View>
    </View>
  );
}
