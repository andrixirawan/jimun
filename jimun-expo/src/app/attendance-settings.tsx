import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Text, View } from 'react-native';

import { AccountButton, AccountError } from '@/components/account-page';
import { ScreenContent } from '@/components/screen-content';
import { FormField } from '@/components/ui/form-field';
import { Skeleton } from '@/components/ui/skeleton';
import { attendanceSite, formatDistance, type AttendanceSite } from '@/lib/attendance';
import { readAttendancePosition } from '@/lib/attendance-location';
import { attendanceSiteQuery, saveAttendanceSite } from '@/lib/attendance-store';

export default function AttendanceSettingsScreen() {
  const site = useQuery(attendanceSiteQuery());
  return (
    <KeyboardAvoidingView className="flex-1" behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
      <ScreenContent standalone>
        {site.isPending ? (
          <>
            <Skeleton label="Memuat lokasi absensi" className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-13 w-full rounded-xl" />
            <Skeleton className="h-13 w-full rounded-xl" />
          </>
        ) : site.isError ? (
          <>
            <AccountError message="Lokasi absensi belum bisa dimuat." />
            <AccountButton label="Coba lagi" busy={site.isFetching} onPress={() => void site.refetch()} />
          </>
        ) : <SiteForm initial={site.data} />}
      </ScreenContent>
    </KeyboardAvoidingView>
  );
}

function formCoordinate(value: string) {
  const coordinate = value.trim().replace(',', '.');
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(coordinate) ? Number(coordinate) : NaN;
}

function SiteForm({ initial }: { initial: AttendanceSite | null }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(initial?.name ?? '');
  const [latitude, setLatitude] = useState(initial?.latitude.toString() ?? '');
  const [longitude, setLongitude] = useState(initial?.longitude.toString() ?? '');
  const [radius, setRadius] = useState(initial?.radius.toString() ?? '100');
  const [validation, setValidation] = useState<string>();

  const gps = useMutation({
    mutationFn: readAttendancePosition,
    networkMode: 'always',
    onSuccess: (position) => {
      setLatitude(position.latitude.toFixed(6));
      setLongitude(position.longitude.toFixed(6));
    },
  });
  const save = useMutation({
    mutationFn: saveAttendanceSite,
    networkMode: 'always',
    onSuccess: (site) => queryClient.setQueryData(attendanceSiteQuery().queryKey, site),
  });
  const busy = gps.isPending || save.isPending;
  const saved = save.data && name.trim() === save.data.name && formCoordinate(latitude) === save.data.latitude
    && formCoordinate(longitude) === save.data.longitude && Number(radius) === save.data.radius;

  function submit() {
    Keyboard.dismiss();
    const result = attendanceSite.safeParse({
      name,
      latitude: formCoordinate(latitude),
      longitude: formCoordinate(longitude),
      radius: Number(radius),
    });
    if (!result.success) {
      const messages = {
        name: 'Masukkan nama lokasi.',
        latitude: 'Latitude harus antara −90 dan 90.',
        longitude: 'Longitude harus antara −180 dan 180.',
        radius: 'Radius harus bilangan bulat antara 25 dan 5.000 meter.',
      } as const;
      const field = result.error.issues[0].path[0] as keyof typeof messages;
      setValidation(messages[field]);
      return;
    }
    setValidation(undefined);
    save.mutate(result.data);
  }

  return (
    <View className="gap-4">
      <Text className="type-body text-muted">Tentukan titik dan radius absensi. Pengaturan dipakai semua akun di perangkat ini.</Text>
      <AccountButton label="Gunakan lokasi saya" icon="gps-line" busy={gps.isPending} disabled={save.isPending} onPress={() => {
        Keyboard.dismiss();
        setValidation(undefined);
        gps.mutate();
      }} />
      {gps.isPending && <Skeleton label="Mengambil koordinat GPS" className="h-3 w-3/4" />}
      {gps.isError && <AccountError message={gps.error.message} />}
      {gps.data?.accuracy != null && <Text className="type-detail text-muted">Akurasi pembacaan GPS terakhir ±{formatDistance(gps.data.accuracy)}</Text>}
      <FormField label="Nama lokasi" icon="map-pin-2-line" placeholder="Misalnya Kantor" value={name} maxLength={60} editable={!busy} onChangeText={setName} />
      <FormField label="Latitude" icon="gps-line" placeholder="-6.200000" value={latitude} maxLength={15} editable={!busy} onChangeText={setLatitude} />
      <FormField label="Longitude" icon="gps-line" placeholder="106.816666" value={longitude} maxLength={15} editable={!busy} onChangeText={setLongitude} />
      <FormField label="Radius (meter)" icon="radar-line" value={radius} inputMode="numeric" maxLength={4} editable={!busy} onChangeText={setRadius} />
      {validation && <AccountError message={validation} />}
      {save.isError && <AccountError message="Lokasi belum bisa disimpan. Coba lagi." />}
      {saved && <Text accessibilityLiveRegion="polite" className="type-label text-accent">Lokasi absensi tersimpan.</Text>}
      <AccountButton label="Simpan lokasi" variant="primary" busy={save.isPending} disabled={gps.isPending} onPress={submit} />
      {(saved || initial) && <AccountButton label="Buka simulasi absensi" variant="text" disabled={busy} onPress={() => router.navigate('/attendance')} />}
    </View>
  );
}
