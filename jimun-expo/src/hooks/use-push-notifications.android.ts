import { isAxiosError } from 'axios';
import { randomUUID } from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { api } from '@/lib/api';
import { pushApiError, type PushNotifications, type PushStatus } from '@/lib/push-notifications';

const accountChannel = 'account-updates';
const checking: PushStatus = { state: 'checking', message: 'Memeriksa izin dan token perangkat…' };
const registered: PushStatus = { state: 'ready', message: 'Token Android terdaftar di Laravel.' };
const receiptTimeout = 'Firebase menerima permintaan, tetapi aplikasi belum mendeteksi push dalam 12 detik. Biarkan aplikasi terbuka dan periksa koneksi perangkat.';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function withTimeout<T>(operation: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function getAndroidToken(): Promise<string> {
  const timeout = 'Firebase belum memberi token Android dalam 15 detik. Periksa internet dan Google Play Services.';
  let token: Notifications.DevicePushToken;
  try {
    token = await withTimeout(Notifications.getDevicePushTokenAsync(), 15000, timeout);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === timeout) throw error;
    if (/googleServicesFile|FirebaseApp|Firebase Messaging instance/i.test(message)) {
      throw new Error('Firebase belum terhubung di APK ini. Periksa google-services.json dan buat ulang APK Android.');
    }
    if (/Expo Go|unavailable on android/i.test(message)) {
      throw new Error('Token FCM memerlukan APK JIMUN yang memasang modul notifikasi Android.');
    }
    if (/MISSING_INSTANCEID_SERVICE/i.test(message)) {
      throw new Error('Layanan token Firebase tidak tersedia. Periksa Google Play Services pada perangkat.');
    }
    if (/SERVICE_NOT_AVAILABLE/i.test(message)) {
      throw new Error('Layanan token Firebase tidak dapat dijangkau. Periksa internet lalu coba lagi.');
    }
    throw new Error('Gagal mengambil token FCM Android. Periksa internet, Google Play Services, dan konfigurasi Firebase di APK.');
  }
  if (token.type !== 'android' || typeof token.data !== 'string' || !token.data.trim()) {
    throw new Error('Firebase tidak mengembalikan token Android yang valid.');
  }
  return token.data;
}

export function usePushNotifications(accessToken: string | null): PushNotifications | null {
  const [snapshot, setSnapshot] = useState<(Omit<PushNotifications, 'sendTest'> & { accessToken: string })>();
  const runTest = useRef<() => void>(undefined);
  const requestedPermission = useRef(false);

  useEffect(() => {
    if (!accessToken) return;

    const controller = new AbortController();
    const { signal } = controller;
    const requestConfig = { headers: { Authorization: `Bearer ${accessToken}` }, signal };
    let pending = Promise.resolve();
    let registeredToken: string | null | undefined;
    let rejectedToken: string | null | undefined;
    let registration = checking;
    let test: PushStatus | undefined;
    let testing = false;

    function publish() {
      if (!signal.aborted && accessToken) setSnapshot({ accessToken, registration, test });
    }

    async function register(token: string | null) {
      if (signal.aborted) return;
      try {
        await api.put('/mobile/push-token', { token }, requestConfig);
      } catch (error) {
        throw new Error(pushApiError(error));
      }
      registeredToken = token;
    }

    async function checkDevice(manual: boolean, rotatedToken?: string): Promise<PushStatus> {
      let channel: Notifications.NotificationChannel | null;
      let permission: Notifications.NotificationPermissionsStatus;
      try {
        channel = await Notifications.setNotificationChannelAsync(accountChannel, {
          name: 'Pembaruan akun',
          importance: AndroidImportance.HIGH,
        });
        permission = await Notifications.getPermissionsAsync();
        if (!signal.aborted && !permission.granted && permission.canAskAgain && (manual || !requestedPermission.current)) {
          requestedPermission.current = true;
          permission = await Notifications.requestPermissionsAsync();
        }
      } catch {
        throw new Error('Gagal memeriksa izin atau kanal notifikasi Android. Periksa pengaturan aplikasi JIMUN.');
      }

      if (!permission.granted || channel?.importance === AndroidImportance.NONE) {
        if (manual || registeredToken !== null) await register(null);
        return {
          state: 'error',
          settings: true,
          message: !permission.granted
            ? 'Izin notifikasi JIMUN ditolak. Aktifkan notifikasi di pengaturan Android.'
            : 'Kanal Pembaruan akun dimatikan. Aktifkan kanal ini di pengaturan notifikasi JIMUN.',
        };
      }

      if (signal.aborted) return checking;
      if (manual && rejectedToken && rejectedToken === registeredToken) {
        try {
          await withTimeout(Notifications.unregisterForNotificationsAsync(), 15000, '');
        } catch {
          throw new Error('Android gagal mengganti token FCM yang ditolak. Periksa internet lalu coba lagi.');
        }
        rejectedToken = undefined;
      }
      await register(rotatedToken ?? await getAndroidToken());
      return registered;
    }

    function syncDevice(manual = false, rotatedToken?: string) {
      pending = pending.then(async () => {
        if (signal.aborted || (rotatedToken && rotatedToken === registeredToken)) return;
        if (rejectedToken && rejectedToken === registeredToken && !manual && !rotatedToken) return;

        registration = checking;
        publish();
        try {
          registration = await checkDevice(manual, rotatedToken);
        } catch (error) {
          registration = {
            state: 'error',
            message: error instanceof Error ? error.message : 'Pemeriksaan token Android gagal.',
          };
        }
        publish();
      });
      return pending;
    }

    async function sendTest() {
      if (testing || signal.aborted) return;
      testing = true;
      test = undefined;
      await syncDevice(true);
      if (signal.aborted || registration.state !== 'ready') {
        testing = false;
        return;
      }

      let subscription: ReturnType<typeof Notifications.addNotificationReceivedListener> | undefined;
      try {
        const testId = randomUUID();
        const receipt = new Promise<void>((resolve) => {
          subscription = Notifications.addNotificationReceivedListener(({ request }) => {
            if (request.content.data?.test_id === testId) resolve();
          });
        });

        test = { state: 'checking', message: 'Mengirim tes push melalui Firebase…' };
        publish();
        const testedToken = registeredToken;
        try {
          const response = await api.post<{ status?: string }>('/mobile/push-test', { test_id: testId }, {
            ...requestConfig,
            timeout: 25000,
          });
          if (response.data?.status !== 'accepted') {
            test = { state: 'error', message: 'Respons tes push dari Laravel tidak valid. Periksa versi backend yang aktif.' };
            return;
          }
        } catch (error) {
          if (isAxiosError<{ code?: string }>(error) && error.response?.data?.code === 'PUSH_TOKEN_UNREGISTERED') {
            rejectedToken = testedToken;
          }
          test = { state: 'error', message: pushApiError(error, true) };
          return;
        }

        test = { state: 'checking', message: 'Firebase menerima tes. Menunggu notifikasi masuk ke Android…' };
        publish();
        await withTimeout(receipt, 12000, receiptTimeout);
        test = { state: 'ready', message: 'Notifikasi tes diterima di perangkat ini.' };
      } catch (error) {
        test = {
          state: 'error',
          message: error instanceof Error && error.message === receiptTimeout
            ? receiptTimeout
            : 'Aplikasi gagal memantau notifikasi tes. Coba lagi.',
        };
      } finally {
        subscription?.remove();
        testing = false;
        publish();
      }
    }

    runTest.current = () => void sendTest();
    const tokenListener = Notifications.addPushTokenListener((token) => {
      if (token.type === 'android' && typeof token.data === 'string' && token.data) {
        void syncDevice(false, token.data);
      }
    });
    const appStateListener = AppState.addEventListener('change', (state) => {
      if (state === 'active' && !testing) void syncDevice();
    });
    void syncDevice();

    return () => {
      controller.abort();
      runTest.current = undefined;
      tokenListener.remove();
      appStateListener.remove();
    };
  }, [accessToken]);

  if (!accessToken) return null;
  const current = snapshot?.accessToken === accessToken ? snapshot : undefined;
  return {
    registration: current?.registration ?? checking,
    test: current?.test,
    sendTest: () => runTest.current?.(),
  };
}
