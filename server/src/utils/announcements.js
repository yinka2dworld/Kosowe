import { z } from 'zod';
import { objectId } from './validation.js';

export const announcementSchema = z.object({
  title: z.string().trim().min(2, 'Enter a title.').max(160),
  body: z.string().trim().min(2, 'Enter the announcement body.').max(5000),
  audience: z.enum(['all', 'teachers', 'class']).default('all'),
  classId: objectId.optional().nullable().or(z.literal('')),
  pinned: z.boolean().optional(),
});

export const announcementUpdateSchema = z.object({
  title: z.string().trim().min(2, 'Enter a title.').max(160).optional(),
  body: z.string().trim().min(2, 'Enter the announcement body.').max(5000).optional(),
  audience: z.enum(['all', 'teachers', 'class']).optional(),
  classId: objectId.optional().nullable().or(z.literal('')),
  pinned: z.boolean().optional(),
});

export const announcementQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  audience: z.enum(['all', 'teachers', 'class']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});

export function announcementRecipientFilter({ schoolId, authorId, audience, classUserIds = [] }) {
  const managementRoles = ['admin', 'adminStaff'];
  const roles =
    audience === 'all' || audience === 'teachers' || audience === 'class'
      ? [...managementRoles, 'teacher']
      : managementRoles;
  const filter = {
    school: schoolId,
    status: 'active',
    role: { $in: roles },
    _id: { $ne: authorId },
  };

  if (audience === 'class') {
    if (classUserIds.length) {
      filter.$or = [
        { role: { $in: managementRoles } },
        { _id: { $in: classUserIds } },
      ];
    } else {
      filter.role = { $in: managementRoles };
    }
  }

  return filter;
}
