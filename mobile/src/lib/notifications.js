import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { getItem, removeItem, setItem } from './storage';

const TOKEN_KEY = 'kosowe_expo_push_token';

export async function enableMobilePush() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('announcements', {
      name: 'Announcements',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
      sound: 'default',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  const permission =
    current.granted || current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
      ? current
      : await Notifications.requestPermissionsAsync();
  if (!permission.granted && permission.ios?.status !== Notifications.IosAuthorizationStatus.PROVISIONAL) {
    throw new Error('Allow notifications in your device settings to receive announcements.');
  }

  const projectId =
    Constants.easConfig?.projectId ||
    Constants.expoConfig?.extra?.eas?.projectId ||
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  if (!projectId) {
    throw new Error(
      'Mobile push is not configured. Set the Expo EAS project ID before enabling notifications.'
    );
  }

  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await api.post('/notifications/mobile', { token });
  await setItem(TOKEN_KEY, token);
  return token;
}

export async function disableMobilePush() {
  const token = await getItem(TOKEN_KEY);
  if (!token) return;
  await api.post('/notifications/mobile/unregister', { token });
  await removeItem(TOKEN_KEY);
}
