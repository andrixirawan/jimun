import { BottomSheet, RNHostView } from '@expo/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useState, type PropsWithChildren } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { AttendanceMap } from '@/components/attendance-map';
import { AppIcon } from '@/components/ui/app-icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TapTarget } from '@/components/ui/tap-target';
import { useCurrentUser } from '@/hooks/use-session';
import { useTheme } from '@/hooks/use-theme';
import { checkAttendance, type AttendanceSite } from '@/lib/attendance';
import { readAttendancePosition } from '@/lib/attendance-location';
import { showAttendanceNotification } from '@/lib/attendance-notification';
import { attendanceSiteQuery, loadAttendanceRecord, saveAttendanceRecord } from '@/lib/attendance-store';
import { useSessionStore } from '@/lib/auth';

function AttendanceLayout({ children, site, position, onHistory, focusRequest, checking }: PropsWithChildren<{
  site?: AttendanceSite;
  position?: Awaited<ReturnType<typeof readAttendancePosition>>;
  onHistory?: () => void;
  focusRequest?: number;
  checking?: boolean;
}>) {
  return (
    <View className="flex-1 bg-[#0b1c21]">
      <View className="relative flex-1 overflow-hidden">
        <AttendanceMap key={focusRequest} site={site} position={position} focusOnUser={Boolean(focusRequest)} checking={checking} />
        {onHistory && (
          <TapTarget onPress={onHistory} className="absolute right-4 top-4 min-h-12 flex-row items-center gap-2 rounded-full border border-[#436065] bg-[#13272c] px-4 active:opacity-75">
            <AppIcon name="time-line" size={18} color="#a8f3d9" />
            <Text className="type-label text-white">Riwayat</Text>
          </TapTarget>
        )}
      </View>
      <View className="rounded-t-[32px] border-t border-line bg-surface px-5 pb-4 pt-5">
        <View className="w-full max-w-[500px] gap-3 self-center">{children}</View>
      </View>
    </View>
  );
}

export default function AttendanceScreen() {
  return useIsFocused() ? <AttendanceContent /> : null;
}

function AttendanceContent() {
  const user = useCurrentUser().data;
  const site = useQuery(attendanceSiteQuery());

  if (site.data && user) {
    return <AttendanceCheck key={`${user.id}:${JSON.stringify(site.data)}`} site={site.data} userId={user.id} />;
  }

  return (
    <AttendanceLayout>
      {site.isPending ? (
        <Skeleton label="Memuat lokasi absensi" className="h-12 w-full rounded-xl" />
      ) : site.isError ? (
        <>
          <AccountError message="Lokasi absensi belum bisa dimuat." />
          <AccountButton label="Muat ulang" busy={site.isFetching} onPress={() => void site.refetch()} />
        </>
      ) : (
        <AccountButton label="Atur lokasi" icon="map-pin-2-line" variant="primary" onPress={() => router.push('/attendance-settings')} />
      )}
    </AttendanceLayout>
  );
}

function AttendanceCheck({ site, userId }: { site: AttendanceSite; userId: number }) {
  const queryClient = useQueryClient();
  const theme = useTheme();
  const [historyOpen, setHistoryOpen] = useState(false);
  const recordKey = ['attendance', 'latest', userId] as const;
  const positionQuery = {
    queryKey: ['attendance', 'position', userId],
    queryFn: readAttendancePosition,
    networkMode: 'always',
    gcTime: 0,
    retry: false,
  } as const;
  const position = useQuery({ ...positionQuery, refetchOnWindowFocus: false, refetchOnReconnect: false });

  const check = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      const token = useSessionStore.getState().accessToken;
      if (!token) throw new Error('Sesi berakhir. Silakan masuk kembali.');
      const current = await queryClient.fetchQuery(positionQuery);
      if (token !== useSessionStore.getState().accessToken) throw new Error('Sesi berubah. Silakan ulangi.');
      if (site !== queryClient.getQueryData(attendanceSiteQuery().queryKey)) throw new Error('Lokasi absensi berubah. Silakan ulangi.');
      const result = checkAttendance(site, current);
      if (result.status !== 'inside') return { status: result.status, time: null };

      const record = { site: site.name, time: Date.now(), distance: result.distance };
      try {
        await saveAttendanceRecord(userId, record);
      } catch {
        throw new Error('Kehadiran belum bisa disimpan.');
      }
      await queryClient.cancelQueries({ queryKey: recordKey });
      queryClient.setQueryData(recordKey, record);
      void showAttendanceNotification().catch(() => undefined);
      return { status: result.status, time: record.time };
    },
  });

  const recordedAt = check.data?.time;
  const recorded = recordedAt != null;
  const message = check.isPending ? 'Menentukan posisi…'
    : recorded ? `Tercatat pukul ${new Date(recordedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
    : check.data?.status === 'outside' ? 'Anda berada di luar area absensi.'
    : check.data?.status === 'uncertain' ? 'Posisi belum akurat. Coba di area terbuka.'
    : undefined;
  const error = check.error ?? position.error;

  return (
    <>
      <AttendanceLayout site={site} position={position.data} onHistory={() => setHistoryOpen(true)} focusRequest={check.submittedAt} checking={check.isPending}>
        <View className="flex-row items-center gap-2">
          <AppIcon name="map-pin-2-line" size={22} color={theme.accent} />
          <Text accessibilityRole="header" numberOfLines={1} className="flex-1 type-heading text-ink">{site.name}</Text>
        </View>
        {error && !check.isPending && !recorded ? (
          <AccountError message={error.message} />
        ) : message ? (
          <Text accessibilityLiveRegion="polite" className={`type-label ${recorded ? 'text-accent' : 'text-muted'}`}>{message}</Text>
        ) : position.isPending && <Skeleton label="Menentukan posisi" className="h-3 w-32" />}
        <AccountButton
          label={recorded ? 'Selesai' : 'Catat kehadiran'}
          icon={recorded ? 'check-line' : 'map-pin-2-line'}
          variant="primary"
          busy={check.isPending}
          onPress={recorded ? () => router.navigate('/home') : () => check.mutate()}
        />
      </AttendanceLayout>
      <AttendanceHistory userId={userId} open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </>
  );
}

function AttendanceHistory({ userId, open, onClose }: { userId: number; open: boolean; onClose: () => void }) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const latest = useQuery({
    queryKey: ['attendance', 'latest', userId],
    queryFn: () => loadAttendanceRecord(userId),
    networkMode: 'always',
    enabled: open,
  });

  return (
    <BottomSheet isPresented={open} onDismiss={onClose} containerColor={theme.surface} contentPadding={{ top: 16, right: 20, bottom: 24, left: 20 }}>
      <RNHostView matchContents>
        <View className="gap-3 self-center" style={{ width: Math.min(width - 40, 460) }}>
          <Text accessibilityRole="header" className="type-heading text-ink">Absensi terakhir</Text>
          {latest.isPending ? <Skeleton label="Memuat absensi terakhir" className="h-14 w-60 rounded-xl" /> :
            latest.isError ? (
              <>
                <AccountError message="Riwayat belum bisa dimuat." />
                <AccountButton label="Muat ulang" busy={latest.isFetching} onPress={() => void latest.refetch()} />
              </>
            ) : latest.data ? (
              <>
                <Text className="type-label text-ink">{latest.data.site}</Text>
                <Text className="type-detail text-muted">{new Date(latest.data.time).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</Text>
              </>
            ) : <Text className="type-detail text-muted">Belum ada absensi tercatat.</Text>}
        </View>
      </RNHostView>
    </BottomSheet>
  );
}
