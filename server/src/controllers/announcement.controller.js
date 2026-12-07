import { Announcement, SchoolClass, Staff } from '../models/index.js';
import { ApiError, asyncHandler, escapeRegex } from '../utils/api.js';
import { announcementQuerySchema, announcementSchema } from '../utils/announcements.js';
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
    if (!data.classId) throw new ApiError(400, 'Select the class for this announcement.');
    const klass = await SchoolClass.exists({ _id: data.classId, school: req.user.school });
    if (!klass) throw new ApiError(400, 'Selected class does not exist.');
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

export const updateAnnouncement = asyncHandler(async (req, res) => {
  const data = announcementSchema.partial().parse(req.body);
  const announcement = await Announcement.findOne({
    _id: req.params.id,
    school: req.user.school,
  });
  if (!announcement) throw new ApiError(404, 'Announcement not found.');

  if (data.title) announcement.title = data.title;
  if (data.body) announcement.body = data.body;
  if (data.pinned !== undefined) announcement.pinned = data.pinned;
  if (data.audience) {
    announcement.audience = data.audience;
    if (data.audience === 'class') {
      if (!data.classId) throw new ApiError(400, 'Select the class for this announcement.');
      const klass = await SchoolClass.exists({ _id: data.classId, school: req.user.school });
      if (!klass) throw new ApiError(400, 'Selected class does not exist.');
      announcement.class = data.classId;
    } else {
      announcement.class = undefined;
    }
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
  const outcome = await Announcement.deleteOne({
    _id: req.params.id,
    school: req.user.school,
  });
  if (!outcome.deletedCount) throw new ApiError(404, 'Announcement not found.');
  emitAnnouncementChange({
    schoolId: req.user.school,
    kind: 'deleted',
  });
  res.status(204).end();
});
