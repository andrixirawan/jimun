import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { useTheme } from '@/hooks/use-theme';
import { bestRecordKey, formatRoundTime, roundSize } from '@/lib/multiplication';
import { loadBestRecord } from '@/lib/multiplication-record';

export function MultiplicationBest() {
  const theme = useTheme();
  const record = useQuery({ queryKey: bestRecordKey, queryFn: loadBestRecord, networkMode: 'always' });

  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-line bg-surface p-4">
      <View className="size-10 items-center justify-center rounded-xl bg-selection">
        <AppIcon name="trophy-line" size={21} color={theme.accent} />
      </View>
      <View className="flex-1">
        <Text className="type-label text-ink">Rekor pribadi</Text>
        {record.isPending ? (
          <Skeleton label="Memuat rekor" className="my-1 h-3 w-3/4" />
        ) : (
          <Text className="type-detail tabular-nums text-muted">
            {record.data
              ? `${record.data.score}/${roundSize} benar · ${formatRoundTime(record.data.elapsedMs, true)}`
              : record.isError ? 'Rekor belum bisa dimuat' : 'Selesaikan satu ronde untuk mencatat rekor'}
          </Text>
        )}
      </View>
    </View>
  );
}
