import { useEffect } from 'react';
import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { API_BASE_URL } from '../lib/config';
import { getAccessToken } from '../lib/session';

export default function AnnouncementRealtime() {
  const { user, school } = useAuth();
  const { show } = useToast();
  const queryClient = useQueryClient();
  const navigation = useNavigation();

  useEffect(() => {
    if (!user?.id || !school?.id) return undefined;
    const socketOrigin = API_BASE_URL.replace(/\/api\/?$/, '');
    const socket = io(socketOrigin, {
      path: '/api/socket.io',
      auth: { token: getAccessToken() },
    });
    socket.io.on('reconnect_attempt', () => {
      socket.auth.token = getAccessToken();
    });

    const invalidateAnnouncementQueries = () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    };
    socket.on('announcement:changed', invalidateAnnouncementQueries);
    socket.on('announcement:notification', (announcement) => {
      invalidateAnnouncementQueries();
      if (String(announcement.authorId) !== String(user.id)) {
        show(`New announcement: ${announcement.title}`, 'info');
      }
    });

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') socket.connect();
      else socket.disconnect();
    });
    if (AppState.currentState !== 'active') socket.disconnect();

    let lastHandledNotificationId = null;
    const openAnnouncement = (response) => {
      const request = response.notification.request;
      if (request.content.data?.type !== 'announcement') return;
      if (request.identifier === lastHandledNotificationId) return;
      lastHandledNotificationId = request.identifier;
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      navigation.navigate('Announcements');
      Notifications.clearLastNotificationResponseAsync().catch((error) => {
        console.error('[notifications] Could not clear the handled notification response:', error);
      });
    };
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(
      openAnnouncement
    );
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) openAnnouncement(response);
      })
      .catch((error) => {
        console.error('[notifications] Could not read the last notification response:', error);
    });

    return () => {
      appStateSubscription.remove();
      responseSubscription.remove();
      socket.disconnect();
    };
  }, [navigation, queryClient, school?.id, show, user?.id]);

  return null;
}
