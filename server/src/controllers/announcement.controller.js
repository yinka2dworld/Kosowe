import { Announcement, SchoolClass, Staff } from '../models/index.js';
import { ApiError, asyncHandler, escapeRegex } from '../utils/api.js';
import {
  announcementQuerySchema,
  announcementSchema,
  announcementUpdateSchema,
} from '../utils/announcements.js';
import {
  emitAnnouncementChange,
  emitAnnouncementNotification,
} from '../realtime.js';
import { sendAnnouncementPush } from '../services/push.service.js';

export const listAnnouncements = asyncHandler(async (req, res) => {
  const query = announcementQuerySchema.parse(req.query);
  const filters = [{ school: req.user.school }];

  if (query.search) {
    const search = new RegExp(escapeRegex(query.search), 'i');
    filters.push({ $or: [{ title: search }, { body: search }] });
  }

  if (query.audience && query.audience !== 'all') {
    filters.push({ audience: query.audience });
  }

  if (req.user.role === 'teacher') {
    const staff = await Staff.findOne({
      school: req.user.school,
      user: req.user._id,
      status: 'active',
    }).select('_id classes');
    const formTeacherClasses = staff
      ? await SchoolClass.find({ school: req.user.school, formTeacher: staff._id }).distinct('_id')
      : [];
    const classIds = [...(staff?.classes || []), ...formTeacherClasses];
    filters.push({
      $or: [
        { audience: { $in: ['all', 'teachers'] } },
        { audience: 'class', class: { $in: classIds } },
      ],
    });
  }

  const announcements = await Announcement.find({ $and: filters })
    .populate('author', 'firstName lastName role')
    .populate('class', 'name')
    .sort({ pinned: -1, publishedAt: -1, createdAt: -1 })
    .limit(query.limit);

  res.json({ items: announcements });
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const data = announcementSchema.parse(req.body);
  if (data.audience === 'class') {
    await resolveAnnouncementClass(req.user.school, data.classId);
  }

  const announcement = await Announcement.create({
    school: req.user.school,
    title: data.title,
    body: data.body,
    audience: data.audience,
    class: data.audience === 'class' ? data.classId : undefined,
    pinned: data.pinned || false,
    author: req.user._id,
    publishedAt: new Date(),
  });
  await announcement.populate([
    { path: 'author', select: 'firstName lastName role' },
    { path: 'class', select: 'name' },
  ]);

  emitAnnouncementChange({
    schoolId: announcement.school,
    kind: 'created',
  });
  emitAnnouncementNotification({
    announcement,
    authorId: req.user._id,
  });
  sendAnnouncementPush(announcement, req.user._id).catch((error) => {
    console.error(`[push] Announcement delivery failed: ${error.message}`);
  });
  res.status(201).json({ announcement, message: 'Announcement published.' });
});

function assertCanManageAnnouncement(user, announcement) {
  if (user.role === 'admin') return;
  if (user.role !== 'adminStaff' || String(announcement.author) !== String(user._id)) {
    throw new ApiError(403, 'You can only manage announcements you created.');
  }
}

async function resolveAnnouncementClass(schoolId, classId) {
  if (!classId) throw new ApiError(400, 'Select the class for this announcement.');
  const klass = await SchoolClass.exists({ _id: classId, school: schoolId });
  if (!klass) throw new ApiError(400, 'Selected class does not exist.');
}

export const updateAnnouncement = asyncHandler(async (req, res) => {
  const data = announcementUpdateSchema.parse(req.body);
  const announcement = await Announcement.findOne({
    _id: req.params.id,
    school: req.user.school,
  });
  if (!announcement) throw new ApiError(404, 'Announcement not found.');
  assertCanManageAnnouncement(req.user, announcement);

  const nextAudience = data.audience ?? announcement.audience;
  const hasClassChange = data.classId !== undefined;
  const nextClassId = hasClassChange ? data.classId || null : announcement.class;

  if (nextAudience === 'class') {
    await resolveAnnouncementClass(req.user.school, nextClassId);
  }

  if (data.title) announcement.title = data.title;
  if (data.body) announcement.body = data.body;
  if (data.pinned !== undefined) announcement.pinned = data.pinned;
  if (data.audience) announcement.audience = data.audience;
  if (nextAudience === 'class') {
    if (hasClassChange || !announcement.class) announcement.class = nextClassId;
  } else if (data.audience || hasClassChange) {
    announcement.class = undefined;
  }

  await announcement.save();
  await announcement.populate([
    { path: 'author', select: 'firstName lastName role' },
    { path: 'class', select: 'name' },
  ]);
  emitAnnouncementChange({
    schoolId: announcement.school,
    kind: 'updated',
  });
  res.json({ announcement, message: 'Announcement updated.' });
});

export const deleteAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findOne({
    _id: req.params.id,
    school: req.user.school,
  });
  if (!announcement) throw new ApiError(404, 'Announcement not found.');
  assertCanManageAnnouncement(req.user, announcement);
  await announcement.deleteOne();
  emitAnnouncementChange({
    schoolId: req.user.school,
    kind: 'deleted',
  });
  res.status(204).end();
});
