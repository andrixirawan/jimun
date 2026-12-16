import { create, isAxiosError } from 'axios';
import { Platform } from 'react-native';

export const laravelUrl = (
  process.env.EXPO_PUBLIC_LARAVEL_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000')
).replace(/\/+$/, '');

export const api = create({
  baseURL: `${laravelUrl}/api/v1`,
  timeout: 15000,
  withCredentials: false,
  headers: { Accept: 'application/json' },
});

export function authError(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    if (!error.response) return 'Koneksi ke JIMUN gagal. Periksa internet lalu coba lagi.';
    if (error.response.status === 429) return 'Terlalu banyak percobaan. Coba lagi sebentar.';
    return fallback;
  }

  return error instanceof Error ? error.message : fallback;
}

export function signInError(error: unknown): string {
  const path = isAxiosError(error) ? error.config?.url : undefined;
  const fallback = path?.startsWith('/auth/mobile/google')
    ? 'Gagal masuk dengan Google. Coba lagi.'
    : 'Belum bisa melanjutkan. Coba lagi.';
  if (!isAxiosError<{ message?: string; errors?: { google?: string[] } }>(error)) {
    return authError(error, fallback);
  }

  const response = error.response;
  if (response && [401, 422, 503].includes(response.status)) {
    return response.data?.errors?.google?.[0] ?? response.data?.message ?? fallback;
  }

  return authError(error, fallback);
}
