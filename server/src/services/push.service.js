import { createRequire } from 'node:module';
import { NotificationSubscription, SchoolClass, Staff, User } from '../models/index.js';
import env from '../config/env.js';
import { announcementRecipientFilter } from '../utils/announcements.js';

const require = createRequire(import.meta.url);
const webPush = require('web-push');

if (env.webPushEnabled) {
  webPush.setVapidDetails(
    env.webPushSubject,
    env.webPushPublicKey,
    env.webPushPrivateKey
  );
}

async function getAnnouncementRecipients(announcement, authorId) {
  let classUserIds = [];
  const classId = announcement.class?._id || announcement.class;
  if (announcement.audience === 'class' && classId) {
    const klass = await SchoolClass.findOne({
      _id: classId,
      school: announcement.school,
    }).select('formTeacher');
    const teacherFilter = {
      school: announcement.school,
      status: 'active',
      $or: [
        { classes: classId },
        ...(klass?.formTeacher ? [{ _id: klass.formTeacher }] : []),
      ],
    };
    const staff = await Staff.find(teacherFilter).select('user');
    classUserIds = staff.map((record) => record.user);
  }

  const recipientFilter = announcementRecipientFilter({
    schoolId: announcement.school,
    authorId,
    audience: announcement.audience,
    classUserIds,
  });
  return User.find(recipientFilter).distinct('_id');
}

async function sendWebPush(subscriptions, payload) {
  const expiredIds = [];
  const results = await Promise.allSettled(
    subscriptions.map(async (record) => {
      const subscription = {
        endpoint: record.endpoint,
        keys: record.keys,
      };
      try {
        await webPush.sendNotification(subscription, JSON.stringify(payload));
      } catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
          expiredIds.push(record._id);
          return;
        }
        throw error;
      }
    })
  );
  if (expiredIds.length) {
    await NotificationSubscription.deleteMany({ _id: { $in: expiredIds } });
  }
  const failures = results.filter((result) => result.status === 'rejected').length;
  if (failures) console.error(`[push] Web Push failed for ${failures} subscription(s).`);
}

async function sendExpoPush(subscriptions, payload) {
  const expiredIds = [];
  const messages = subscriptions.map((record) => ({
    to: record.token,
    sound: 'default',
    title: payload.title,
    body: payload.body,
    data: { type: 'announcement', announcementId: payload.id },
    channelId: 'announcements',
    priority: 'high',
  }));
  for (let offset = 0; offset < messages.length; offset += 100) {
    const batch = messages.slice(offset, offset + 100);
    const records = subscriptions.slice(offset, offset + 100);
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        console.error(`[push] Expo Push returned HTTP ${response.status}.`);
        continue;
      }
      const result = await response.json();
      for (const [index, ticket] of (result.data || []).entries()) {
        if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') {
          expiredIds.push(records[index]._id);
        } else if (ticket.status === 'error') {
          console.error(`[push] Expo Push ticket error: ${ticket.details?.error || ticket.message}`);
        }
      }
    } catch (error) {
      console.error(`[push] Expo Push delivery failed: ${error.message}`);
    }
  }
  if (expiredIds.length) {
    await NotificationSubscription.deleteMany({ _id: { $in: expiredIds } });
  }
}

export async function sendAnnouncementPush(announcement, authorId) {
  const recipientIds = await getAnnouncementRecipients(announcement, authorId);
  if (!recipientIds.length) return;
  const subscriptions = await NotificationSubscription.find({
    school: announcement.school,
    user: { $in: recipientIds },
  });
  if (!subscriptions.length) return;

  const payload = {
    id: String(announcement._id),
    title: announcement.title,
    body:
      announcement.body.length > 280
        ? `${announcement.body.slice(0, 277)}...`
        : announcement.body,
    url: '/announcements',
  };
  const webSubscriptions = subscriptions.filter((record) => record.platform === 'web');
  const expoSubscriptions = subscriptions.filter((record) => record.platform === 'expo');
  const deliveries = [];
  if (env.webPushEnabled && webSubscriptions.length) {
    deliveries.push(sendWebPush(webSubscriptions, payload));
  }
  if (expoSubscriptions.length) deliveries.push(sendExpoPush(expoSubscriptions, payload));
  await Promise.all(deliveries);
}
