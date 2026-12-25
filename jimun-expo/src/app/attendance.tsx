import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { AppIcon } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { useCurrentUser } from '@/hooks/use-session';
import { checkAttendance, formatDistance, type AttendanceSite } from '@/lib/attendance';
import { readAttendancePosition } from '@/lib/attendance-location';
import { attendanceSiteQuery, loadAttendanceRecord, saveAttendanceRecord } from '@/lib/attendance-store';
import { useSessionStore } from '@/lib/auth';

const styles = {
  outerRing: { width: 164, height: 164, borderColor: '#33605e' },
  middleRing: { width: 118, height: 118, borderColor: '#47807b' },
  innerRing: { width: 72, height: 72, borderColor: '#5ea696' },
};

function AttendanceRadar({ pending, status }: { pending: boolean; status?: ReturnType<typeof checkAttendance>['status'] }) {
  const tint = status === 'inside' ? '#a4f5cc' : status === undefined ? '#83e8d5' : '#ffd191';
  return (
    <View aria-hidden className="h-[184px] items-center justify-center">
      <View className="absolute h-px w-48 bg-[#315155]" />
      <View className="absolute h-44 w-px bg-[#315155]" />
      <View className="absolute rounded-full border" style={styles.outerRing} />
      <View className="absolute rounded-full border" style={styles.middleRing} />
      <View className="absolute items-center justify-center rounded-full border bg-[#173e40]" style={styles.innerRing}>
        {pending ? <Skeleton className="size-7 rounded-full" /> : (
          <AppIcon name={status === 'inside' ? 'check-line' : 'gps-line'} size={34} color={tint} />
        )}
      </View>
    </View>
  );
}

export default function AttendanceScreen() {
  const user = useCurrentUser().data;
  const site = useQuery(attendanceSiteQuery());

  return (
    <ScreenContent standalone>
      {site.isPending ? (
        <>
          <Skeleton label="Memuat lokasi absensi" className="h-72 w-full rounded-3xl" />
          <Skeleton className="h-16 w-full rounded-2xl" />
        </>
      ) : site.isError ? (
        <>
          <AccountError message="Lokasi absensi belum bisa dimuat." />
          <AccountButton label="Coba lagi" busy={site.isFetching} onPress={() => void site.refetch()} />
        </>
      ) : site.data && user ? (
        <AttendanceCheck key={`${user.id}:${JSON.stringify(site.data)}`} site={site.data} userId={user.id} />
      ) : (
        <>
          <View className="overflow-hidden rounded-3xl bg-[#102a35] p-5">
            <AttendanceRadar pending={false} />
            <Text accessibilityRole="header" className="type-title text-white">Siapkan lokasi</Text>
            <Text className="mt-1 type-body text-[#bfdedc]">Pilih titik dan radius untuk mulai simulasi absensi GPS.</Text>
          </View>
          <AccountButton label="Atur lokasi absensi" icon="map-pin-2-line" variant="primary" onPress={() => router.push('/attendance-settings')} />
        </>
      )}
    </ScreenContent>
  );
}

const resultLabels = {
  inside: 'Kehadiran tercatat',
  outside: 'Di luar radius',
  uncertain: 'Posisi belum cukup akurat',
} as const;

function AttendanceCheck({ site, userId }: { site: AttendanceSite; userId: number }) {
  const queryClient = useQueryClient();
  const recordKey = ['attendance', 'latest', userId] as const;
  const latest = useQuery({
    queryKey: recordKey,
    queryFn: () => loadAttendanceRecord(userId),
    networkMode: 'always',
  });
  const check = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const token = useSessionStore.getState().accessToken;
      if (!token) throw new Error('Sesi berakhir. Silakan masuk kembali.');
      const position = await readAttendancePosition();
      if (token !== useSessionStore.getState().accessToken) {
        throw new Error('Sesi berubah. Coba absen lagi.');
      }
      if (site !== queryClient.getQueryData(attendanceSiteQuery().queryKey)) {
        throw new Error('Lokasi absensi berubah. Coba absen lagi.');
      }
      const result = checkAttendance(site, position);
      if (result.status !== 'inside') return result;

      const record = { site: site.name, time: Date.now(), distance: result.distance };
      try {
        await saveAttendanceRecord(userId, record);
      } catch {
        throw new Error('Kehadiran belum bisa disimpan. Coba lagi.');
      }
      queryClient.setQueryData(recordKey, record);
      return result;
    },
  });

  const result = check.data;
  const title = check.isPending ? 'Membaca GPS…' : result ? resultLabels[result.status] : 'Siap cek lokasi';
  const description = check.isPending ? 'Tunggu sampai perangkat memperoleh posisi.' :
    result?.status === 'inside' ? 'Hasil simulasi tersimpan di perangkat.' :
    result?.status === 'outside' ? 'Dekati titik absensi, lalu periksa kembali.' :
    result?.status === 'uncertain' ? 'Coba di area terbuka atau aktifkan lokasi presisi.' :
    'Periksa posisi untuk mencatat kehadiran simulasi.';

  return (
    <View className="gap-4">
      <View className="overflow-hidden rounded-3xl bg-[#102a35] px-5 pb-5 pt-4">
        <LinearGradient colors={['#183b48', '#0a202d']} style={StyleSheet.absoluteFill} />
        <View className="flex-row items-center gap-2">
          <AppIcon name="shield-check-line" size={17} color="#83e8d5" />
          <Text className="type-caption tracking-widest text-[#99e4d7]">SIMULASI GPS</Text>
        </View>
        <AttendanceRadar pending={check.isPending} status={result?.status} />
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" className="type-title text-white">{title}</Text>
        <Text className="mt-1 type-detail text-[#bfdedc]">{description}</Text>
        <View className="mt-4 flex-row gap-2">
          <View className="min-h-16 min-w-0 flex-1 justify-center gap-1 rounded-xl bg-[#21434b] px-3 py-2">
            <Text className="type-caption text-[#b6d5d1]">Jarak ke titik</Text>
            {check.isPending ? <Skeleton className="h-4 w-14" /> : (
              <Text className="type-heading tabular-nums text-white">{result ? formatDistance(result.distance) : '—'}</Text>
            )}
          </View>
          <View className="min-h-16 min-w-0 flex-1 justify-center gap-1 rounded-xl bg-[#21434b] px-3 py-2">
            <Text className="type-caption text-[#b6d5d1]">Akurasi GPS</Text>
            {check.isPending ? <Skeleton className="h-4 w-14" /> : (
              <Text className="type-heading tabular-nums text-white">{result?.accuracy != null ? `±${formatDistance(result.accuracy)}` : '—'}</Text>
            )}
          </View>
        </View>
      </View>

      <View className="gap-2 rounded-2xl border border-line bg-surface p-4">
        <View className="flex-row items-start gap-3">
          <View className="size-10 items-center justify-center rounded-xl bg-selection">
            <Text accessible={false} className="font-bold text-accent">GPS</Text>
          </View>
          <View className="min-w-0 flex-1">
            <Text className="type-caption text-muted">Lokasi absensi</Text>
            <Text className="type-heading text-ink">{site.name}</Text>
            <Text className="type-detail text-muted">Radius {formatDistance(site.radius)}</Text>
          </View>
        </View>
        <AccountButton label="Ubah lokasi" variant="text" disabled={check.isPending} onPress={() => router.push('/attendance-settings')} />
      </View>

      {check.isError && <AccountError message={check.error.message} />}
      <AccountButton label="Cek GPS & absen" icon="gps-line" variant="primary" busy={check.isPending} onPress={() => check.mutate()} />

      {latest.isPending ? <Skeleton label="Memuat absensi terakhir" className="h-16 w-full rounded-2xl" /> :
        latest.isError ? (
          <View className="gap-2">
            <AccountError message="Absensi terakhir belum bisa dimuat." />
            <AccountButton label="Muat ulang" busy={latest.isFetching} onPress={() => void latest.refetch()} />
          </View>
        ) : latest.data && (
          <View className="gap-1 rounded-2xl border border-line bg-surface p-4">
            <Text accessibilityRole="header" className="type-label text-ink">Absensi terakhir</Text>
            <Text className="type-detail text-muted">{latest.data.site} · {formatDistance(latest.data.distance)} dari titik</Text>
            <Text className="type-detail text-muted">{new Date(latest.data.time).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
          </View>
        )}
    </View>
  );
}
