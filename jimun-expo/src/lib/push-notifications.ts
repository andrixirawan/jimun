import { isAxiosError } from 'axios';
import { createContext } from 'react';

export type PushStatus = {
  state: 'checking' | 'ready' | 'error';
  message: string;
  settings?: boolean;
};

export type PushNotifications = {
  registration: PushStatus;
  test?: PushStatus;
  sendTest: () => void;
};

export const PushNotificationsContext = createContext<PushNotifications | null>(null);

const serverErrors = new Map([
  ['PUSH_TOKEN_MISSING', 'Token perangkat belum tersimpan di Laravel. Jalankan tes lagi untuk mendaftarkan ulang token.'],
  ['PUSH_TOKEN_UNREGISTERED', 'Firebase sudah tidak mengenali token perangkat ini. Jalankan tes lagi untuk meminta token baru.'],
  ['FCM_DEPENDENCY_MISSING', 'Paket google/auth belum terpasang di Laravel. Jalankan composer install di server.'],
  ['FCM_CREDENTIALS_MISSING', 'FCM_CREDENTIALS belum diisi di Laravel. Isi dengan path ke JSON service account Firebase.'],
  ['FCM_CREDENTIALS_UNREADABLE', 'Laravel gagal membaca file FCM_CREDENTIALS. Periksa path dan izin baca file.'],
  ['FCM_CREDENTIALS_INVALID', 'Isi file FCM_CREDENTIALS bukan konfigurasi service account Firebase yang lengkap.'],
  ['FCM_AUTH_FAILED', 'Autentikasi Firebase dari Laravel gagal. Periksa apakah kunci service account masih aktif.'],
  ['FCM_OAUTH_CONNECTION_FAILED', 'Laravel gagal terhubung ke oauth2.googleapis.com untuk meminta akses Firebase. Periksa koneksi keluar server.'],
  ['FCM_CONNECTION_FAILED', 'Laravel gagal terhubung ke Firebase. Periksa koneksi keluar server ke fcm.googleapis.com.'],
  ['FCM_SENDER_ID_MISMATCH', 'Proyek Firebase di APK berbeda dari proyek pengiriman Laravel. Cocokkan google-services.json dan FCM_CREDENTIALS.'],
  ['FCM_TOKEN_REJECTED', 'Firebase menolak token perangkat. Periksa konfigurasi Firebase di APK.'],
  ['FCM_API_DISABLED', 'Firebase Cloud Messaging API belum aktif di proyek Google Cloud.'],
  ['FCM_PERMISSION_DENIED', 'Service account Laravel tidak punya izin mengirim push di proyek Firebase ini.'],
  ['FCM_QUOTA_EXCEEDED', 'Batas pengiriman Firebase tercapai. Coba lagi nanti.'],
  ['FCM_UNAVAILABLE', 'Layanan Firebase sedang bermasalah. Coba lagi nanti.'],
  ['FCM_SEND_FAILED', 'Firebase menolak pengiriman. Periksa log Laravel untuk kode FCM_SEND_FAILED.'],
]);

export function pushApiError(error: unknown, testing = false): string {
  const step = testing ? 'Tes push' : 'Registrasi token di Laravel';
  if (!isAxiosError<{ code?: string }>(error)) return `${step} gagal. Coba lagi.`;

  const response = error.response;
  if (!response) {
    return error.code === 'ECONNABORTED'
      ? `${step} melewati batas waktu. Coba lagi.`
      : `${step} gagal terhubung ke server JIMUN. Periksa internet lalu coba lagi.`;
  }

  const code = response.data?.code;
  const reason = code && serverErrors.get(code);
  if (reason) return `${reason} (${code})`;

  switch (response.status) {
    case 401:
    case 403:
      return `Sesi aplikasi ditolak Laravel (HTTP ${response.status}). Keluar lalu masuk kembali.`;
    case 404:
    case 405:
      return `Rute ${testing ? 'tes push' : 'registrasi token'} belum tersedia di Laravel (HTTP ${response.status}). Periksa versi backend yang aktif.`;
    case 419:
      return 'Laravel menolak sesi API (HTTP 419). Keluar lalu masuk kembali.';
    case 422:
      return testing
        ? 'Laravel menolak data tes push (HTTP 422).'
        : 'Laravel menolak format token Android (HTTP 422).';
    case 429:
      return `${step} terlalu sering (HTTP 429). Tunggu satu menit lalu coba lagi.`;
    default:
      return `${step} gagal (HTTP ${response.status}). Periksa log Laravel.`;
  }
}
