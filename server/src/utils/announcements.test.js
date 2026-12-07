import assert from 'node:assert/strict';
import test from 'node:test';
import {
  announcementQuerySchema,
  announcementRecipientFilter,
  announcementSchema,
} from './announcements.js';

test('announcements default to the supported all-staff audience', () => {
  const parsed = announcementSchema.parse({ title: 'School update', body: 'New term begins soon.' });

  assert.equal(parsed.audience, 'all');
});

test('unsupported student and parent audiences are rejected', () => {
  for (const audience of ['students', 'parents']) {
    assert.throws(() =>
      announcementSchema.parse({
        title: 'School update',
        body: 'New term begins soon.',
        audience,
      })
    );
  }
});

test('pinned must be a boolean instead of coercing string values', () => {
  assert.throws(() =>
    announcementSchema.parse({
      title: 'School update',
      body: 'New term begins soon.',
      pinned: 'false',
    })
  );
});

test('announcement list query applies defaults and bounds', () => {
  assert.equal(announcementQuerySchema.parse({}).limit, 100);
  assert.equal(announcementQuerySchema.parse({ limit: '25' }).limit, 25);
  assert.throws(() => announcementQuerySchema.parse({ limit: '101' }));
  assert.throws(() => announcementQuerySchema.parse({ search: 'x'.repeat(121) }));
});

test('class announcement recipients include only assigned teachers and school managers', () => {
  const filter = announcementRecipientFilter({
    schoolId: 'school',
    authorId: 'author',
    audience: 'class',
    classUserIds: ['class-teacher'],
  });

  assert.deepEqual(filter.role, { $in: ['admin', 'adminStaff', 'teacher'] });
  assert.deepEqual(filter.$or, [
    { role: { $in: ['admin', 'adminStaff'] } },
    { _id: { $in: ['class-teacher'] } },
  ]);
  assert.deepEqual(filter._id, { $ne: 'author' });
});
