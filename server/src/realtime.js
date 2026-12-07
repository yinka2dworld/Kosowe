import { Server } from 'socket.io';
import env from './config/env.js';
import { School, SchoolClass, Staff, User } from './models/index.js';
import { ROLE_VALUES } from './models/common.js';
import { verifyAccessToken } from './utils/tokens.js';
import { subscriptionState } from './utils/subscription.js';

let io;

const allowedOrigins = String(env.clientUrl)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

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
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string' || !token) {
        return next(new Error('Authentication required.'));
      }

      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub).select('school role status');
      if (!user || user.status !== 'active' || !ROLE_VALUES.includes(user.role)) {
        return next(new Error('This account is no longer active.'));
      }
      if (!['admin', 'teacher', 'adminStaff'].includes(user.role) || !user.school) {
        return next(new Error('Notifications are unavailable for this account.'));
      }

      const school = await School.findById(user.school).select('status subscription');
      if (!school || school.status !== 'active') {
        return next(new Error('This school account is unavailable.'));
      }
      if (!subscriptionState(school.subscription).hasAccess) {
        return next(new Error('Your school subscription has expired.'));
      }

      socket.data.userId = user._id.toString();
      socket.data.schoolId = user.school.toString();
      socket.join(schoolRoom(socket.data.schoolId));
      if (user.role === 'admin' || user.role === 'adminStaff') {
        socket.join(managementRoom(socket.data.schoolId));
      } else {
        socket.join(teacherRoom(socket.data.schoolId));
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
        for (const classId of [...(staff?.classes || []), ...formTeacherClasses]) {
          socket.join(classRoom(socket.data.schoolId, classId));
        }
      }

      const accessEndsAt =
        school.subscription.status === 'trialing'
          ? school.subscription.trialEndsAt
          : school.subscription.status === 'active'
            ? school.subscription.currentPeriodEnd
            : null;
      if (accessEndsAt) {
        const expiryTimer = setTimeout(
          () => socket.disconnect(true),
          Math.max(0, new Date(accessEndsAt).getTime() - Date.now())
        );
        socket.once('disconnect', () => clearTimeout(expiryTimer));
      }
      return next();
    } catch (error) {
      return next(new Error(error.message || 'Authentication failed.'));
    }
  });

  return io;
}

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

export function emitAnnouncementChange({ schoolId, kind }) {
  if (!io) return;
  io.to(schoolRoom(schoolId)).emit('announcement:changed', {
    kind,
  });
}

export function emitAnnouncementNotification({ announcement, authorId }) {
  if (!io) return;

  const schoolId = String(announcement.school);
  const rooms = [managementRoom(schoolId)];
  if (announcement.audience === 'all' || announcement.audience === 'teachers') {
    rooms.push(teacherRoom(schoolId));
  } else if (announcement.audience === 'class' && announcement.class) {
    const classId = announcement.class._id || announcement.class;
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
