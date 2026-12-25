import {
  AndroidImportance, getPermissionsAsync, requestPermissionsAsync,
  scheduleNotificationAsync, setNotificationChannelAsync, setNotificationHandler,
} from 'expo-notifications';

const channelId = 'attendance';

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function showAttendanceNotification() {
  const android = process.env.EXPO_OS === 'android';
  if (android) await setNotificationChannelAsync(channelId, { name: 'Kehadiran', importance: AndroidImportance.HIGH });

  let permission = await getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await requestPermissionsAsync();
  if (!permission.granted) return;

  await scheduleNotificationAsync({
    content: {
      title: 'Kehadiran tercatat',
      body: 'Absensi Anda berhasil disimpan.',
      sound: 'default',
    },
    trigger: android ? { channelId } : null,
  });
}
