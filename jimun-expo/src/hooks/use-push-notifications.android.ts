import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { api } from '@/lib/api';

const accountChannel = 'account-updates';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function usePushNotifications(accessToken: string | null) {
  const requestedPermission = useRef(false);

  useEffect(() => {
    if (!accessToken) return;

    const controller = new AbortController();
    const { signal } = controller;
    let pending = Promise.resolve();
    let registeredToken: string | null | undefined;

    async function register(token: string | null) {
      if (signal.aborted || registeredToken === token) return;

      await api.put('/mobile/push-token', { token }, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });

      registeredToken = token;
    }

    function schedule(sync: () => Promise<void>) {
      pending = pending.then(async () => {
        if (!signal.aborted) await sync();
      }).catch(() => {
        // Try again when the app returns to the foreground.
      });
    }

    function syncDevice() {
      schedule(async () => {
        await Notifications.setNotificationChannelAsync(accountChannel, {
          name: 'Pembaruan akun',
          importance: AndroidImportance.HIGH,
        });

        let permission = await Notifications.getPermissionsAsync();
        if (!signal.aborted && !permission.granted && permission.canAskAgain && !requestedPermission.current) {
          requestedPermission.current = true;
          permission = await Notifications.requestPermissionsAsync();
        }

        if (signal.aborted) return;

        if (!permission.granted) {
          await register(null);
          return;
        }

        const token = await Notifications.getDevicePushTokenAsync();
        if (token.type === 'android' && typeof token.data === 'string') {
          await register(token.data);
        }
      });
    }

    const tokenListener = Notifications.addPushTokenListener((token) => {
      schedule(async () => {
        if (token.type !== 'android' || typeof token.data !== 'string') return;

        const { granted } = await Notifications.getPermissionsAsync();
        await register(granted ? token.data : null);
      });
    });

    const appStateListener = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncDevice();
    });

    syncDevice();

    return () => {
      controller.abort();
      tokenListener.remove();
      appStateListener.remove();
    };
  }, [accessToken]);
}
