
import { Server } from 'socket.io';
import env from './config/env.js';
import { School, SchoolClass, Staff, User } from './models/index.js';
import { ROLE_VALUES } from './models/common.js';
import { verifyAccessToken } from './utils/tokens.js';
import { subscriptionState } from './utils/subscription.js';

let io;

const MAX_TIMEOUT_MS = 2_147_000_000;

const ALLOWED_ROLES = new Set(['admin', 'teacher', 'adminStaff']);

const allowedOrigins = String(env.clientUrl)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

/**
 * Schedule a callback for a specific timestamp.
 *
 * Node.js setTimeout cannot safely handle delays longer than
 * approximately 24.8 days. Longer delays are handled in chunks.
 *
 * Returns a cleanup function that cancels the scheduled timeout.
 */
function scheduleAt(callback, timestamp) {
  let timer = null;
  let cancelled = false;

  function scheduleNext() {
    if (cancelled) return;

    const remaining = timestamp - Date.now();

    if (remaining <= 0) {
      callback();
      return;
    }

    timer = setTimeout(
      scheduleNext,
      Math.min(remaining, MAX_TIMEOUT_MS)
    );
  }

  scheduleNext();

  return () => {
    cancelled = true;

    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

/**
 * Get the subscription access expiration timestamp.
 */
function getSubscriptionExpiry(subscription) {
  if (!subscription) return null;

  const accessEndsAt =
    subscription.status === 'trialing'
      ? subscription.trialEndsAt
      : subscription.status === 'active'
        ? subscription.currentPeriodEnd
        : null;

  if (!accessEndsAt) return null;

  const timestamp = new Date(accessEndsAt).getTime();

  return Number.isFinite(timestamp) ? timestamp : null;
}

export function initializeRealtime(server) {
  io = new Server(server, {
    path: '/api/socket.io',
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
    },
  });

  io.use(async (socket, next) => {
    try {
      // 1. Authenticate the connection.
      const token = socket.handshake.auth?.token;

      if (typeof token !== 'string' || !token.trim()) {
        return next(new Error('Authentication required.'));
      }

      const payload = verifyAccessToken(token);

      // 2. Verify the user.
      const user = await User.findById(payload.sub)
        .select('school role status');

      if (
        !user ||
        user.status !== 'active' ||
        !ROLE_VALUES.includes(user.role)
      ) {
        return next(
          new Error('This account is no longer active.')
        );
      }

      if (!ALLOWED_ROLES.has(user.role) || !user.school) {
        return next(
          new Error('Notifications are unavailable for this account.')
        );
      }

      // 3. Verify the school.
      const school = await School.findById(user.school)
        .select('status subscription');

      if (!school || school.status !== 'active') {
        return next(
          new Error('This school account is unavailable.')
        );
      }

      // 4. Verify subscription access.
      const subscription = school.subscription;

      if (!subscriptionState(subscription).hasAccess) {
        return next(
          new Error('Your school subscription has expired.')
        );
      }

      // 5. Store authenticated connection data.
      const schoolId = school._id.toString();
      const userId = user._id.toString();

      socket.data.userId = userId;
      socket.data.schoolId = schoolId;
      socket.data.role = user.role;

      // 6. Join the appropriate school room.
      socket.join(schoolRoom(schoolId));

      if (user.role === 'admin' || user.role === 'adminStaff') {
        socket.join(managementRoom(schoolId));
      } else {
        socket.join(teacherRoom(schoolId));

        // 7. Resolve teacher class permissions.
        const staff = await Staff.findOne({
          school: user.school,
          user: user._id,
          status: 'active',
        }).select('_id classes');

        const formTeacherClasses = staff
          ? await SchoolClass.find({
              school: user.school,
              formTeacher: staff._id,
            }).distinct('_id')
          : [];

        // Prevent duplicate room joins.
        const classIds = new Set([
          ...(staff?.classes || []).map(String),
          ...formTeacherClasses.map(String),
        ]);

        for (const classId of classIds) {
          socket.join(classRoom(schoolId, classId));
        }
      }

      // 8. Schedule subscription expiration.
      const expiryTimestamp = getSubscriptionExpiry(subscription);

      if (expiryTimestamp !== null) {
        const cancelExpiryTimer = scheduleAt(() => {
          socket.disconnect(true);
        }, expiryTimestamp);

        // Always clean up the timer when the socket disconnects.
        socket.once('disconnect', cancelExpiryTimer);
      }

      return next();
    } catch (error) {
      // Log server-side errors without exposing internal details.
      console.error(
        '[realtime] Socket authentication failed:',
        error
      );

      return next(new Error('Authentication failed.'));
    }
  });

  return io;
}

/**
 * Socket room helpers.
 */

function schoolRoom(schoolId) {
  return `school:${String(schoolId)}`;
}

function managementRoom(schoolId) {
  return `${schoolRoom(schoolId)}:management`;
}

function teacherRoom(schoolId) {
  return `${schoolRoom(schoolId)}:teachers`;
}

function classRoom(schoolId, classId) {
  return `${schoolRoom(schoolId)}:class:${String(classId)}`;
}

/**
 * Emit announcement changes to a school.
 */
export function emitAnnouncementChange({ schoolId, kind }) {
  if (!io) return;

  io.to(schoolRoom(schoolId)).emit('announcement:changed', {
    kind,
  });
}

/**
 * Emit announcement notifications to the appropriate audience.
 */
export function emitAnnouncementNotification({
  announcement,
  authorId,
}) {
  if (!io) return;

  const schoolId = String(announcement.school);

  const rooms = [managementRoom(schoolId)];

  if (
    announcement.audience === 'all' ||
    announcement.audience === 'teachers'
  ) {
    rooms.push(teacherRoom(schoolId));
  } else if (
    announcement.audience === 'class' &&
    announcement.class
  ) {
    const classId =
      announcement.class._id || announcement.class;

    rooms.push(classRoom(schoolId, classId));
  }

  io.to(rooms).emit('announcement:notification', {
    id: String(announcement._id),
    title: announcement.title,
    body: announcement.body,
    authorId: String(authorId),
    publishedAt: announcement.publishedAt,
  });
}

