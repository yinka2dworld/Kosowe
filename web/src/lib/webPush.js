import api from './api.js';

function decodeVapidKey(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export async function enableWebPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Background notifications are not supported by this browser.');
  }
  if (!window.isSecureContext) {
    throw new Error('Background notifications require HTTPS (localhost is supported for development).');
  }

  const config = await api.get('/notifications/config');
  if (!config.webPushEnabled || !config.vapidPublicKey) {
    throw new Error('Web push is not configured on the server yet.');
  }

  const permission =
    Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
  if (permission !== 'granted') {
    throw new Error('Allow notifications in your browser settings to receive announcements.');
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeVapidKey(config.vapidPublicKey),
    }));
  await api.post('/notifications/web', subscription.toJSON());
  return subscription;
}

export async function disableWebPush({ accessToken } = {}) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  const [unregisterResult, unsubscribeResult] = await Promise.allSettled([
    api.post(
      '/notifications/web/unregister',
      { endpoint: subscription.endpoint },
      accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined
    ),
    subscription.unsubscribe(),
  ]);
  if (unregisterResult.status === 'rejected') throw unregisterResult.reason;
  if (unsubscribeResult.status === 'rejected') throw unsubscribeResult.reason;
}
