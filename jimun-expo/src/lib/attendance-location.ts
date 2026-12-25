import { Accuracy, getCurrentPositionAsync, hasServicesEnabledAsync, requestForegroundPermissionsAsync } from 'expo-location';

import { coordinates } from './attendance';

export async function readAttendancePosition() {
  if (process.env.EXPO_OS === 'web') {
    throw new Error('Pemeriksaan GPS tersedia di aplikasi Android dan iOS.');
  }
  const permission = await requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new Error(permission.canAskAgain
      ? 'Izinkan akses lokasi lalu coba lagi.'
      : 'Aktifkan izin lokasi JIMUN di pengaturan perangkat, lalu coba lagi.');
  }

  if (!await hasServicesEnabledAsync()) {
    throw new Error('Layanan lokasi nonaktif. Nyalakan lokasi di perangkat lalu coba lagi.');
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      getCurrentPositionAsync({ accuracy: Accuracy.High }).catch(() => {
        throw new Error('GPS belum bisa membaca posisi. Periksa layanan lokasi lalu coba lagi.');
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Sinyal GPS belum ditemukan. Pindah ke area terbuka lalu coba lagi.')), 20_000);
      }),
    ]);
    if (position.mocked === true) {
      throw new Error('Lokasi simulasi terdeteksi. Gunakan lokasi asli perangkat.');
    }
    if (position.mocked !== false) {
      throw new Error('Sumber posisi GPS belum bisa diperiksa. Ambil lokasi lagi.');
    }
    const age = Date.now() - position.timestamp;
    if (!Number.isFinite(age) || age < -5000 || age > 30_000) {
      throw new Error('Waktu pembacaan GPS tidak valid atau sudah terlalu lama. Ambil lokasi lagi.');
    }
    const point = coordinates.safeParse(position.coords);
    if (!point.success) throw new Error('Koordinat GPS tidak valid. Ambil lokasi lagi.');
    return { ...point.data, accuracy: position.coords.accuracy };
  } finally {
    clearTimeout(timer);
  }
}
