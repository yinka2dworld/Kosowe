import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as auth from '../controllers/auth.controller.js';
import * as academics from '../controllers/academic.controller.js';
import * as people from '../controllers/people.controller.js';
import * as attendance from '../controllers/attendance.controller.js';
import * as results from '../controllers/result.controller.js';
import * as finance from '../controllers/finance.controller.js';
import * as announcements from '../controllers/announcement.controller.js';
import * as notifications from '../controllers/notification.controller.js';
import * as school from '../controllers/school.controller.js';
import * as billing from '../controllers/billing.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { subscriptionGuard } from '../middleware/subscription.js';
import { PLANS, PLAN_PERIOD_DAYS } from '../utils/plans.js';

const router = Router();

const admin = requireRole('admin');
const staff = requireRole('admin', 'teacher');
const officeStaff = requireRole('admin', 'adminStaff');
const schoolStaff = requireRole('admin', 'teacher', 'adminStaff');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait a few minutes and try again.' },
});

const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many payment requests. Please wait a minute and try again.' },
});

// ---------- Auth ----------
router.get('/auth/config', auth.authConfig);
router.post('/auth/register-school', authLimiter, auth.registerSchool);
router.post('/auth/login', authLimiter, auth.login);
router.post('/auth/google', authLimiter, auth.googleAuth);
router.get('/auth/google/start', authLimiter, auth.googleStart);
router.get('/auth/google/callback', auth.googleCallback);
router.post('/auth/google/exchange', authLimiter, auth.googleExchange);
router.post('/auth/refresh', auth.refresh);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', requireAuth, auth.me);
router.patch('/auth/password', requireAuth, auth.changePassword);

// ---------- Notifications ----------
router.get(
  '/notifications/config',
  requireAuth,
  schoolStaff,
  subscriptionGuard,
  notifications.getNotificationConfig
);
router.post(
  '/notifications/web',
  requireAuth,
  schoolStaff,
  subscriptionGuard,
  notifications.registerWebPush
);
router.post(
  '/notifications/web/unregister',
  requireAuth,
  schoolStaff,
  notifications.unregisterWebPush
);
router.post(
  '/notifications/mobile',
  requireAuth,
  schoolStaff,
  subscriptionGuard,
  notifications.registerExpoPush
);
router.post(
  '/notifications/mobile/unregister',
  requireAuth,
  schoolStaff,
  notifications.unregisterExpoPush
);

// ---------- Billing (no subscription guard, so renewal is always possible) ----------
router.get('/billing', requireAuth, admin, billing.getBilling);
router.get('/billing/plans', requireAuth, admin, (req, res) => {
  res.json({ plans: Object.values(PLANS), periods: PLAN_PERIOD_DAYS });
});
router.post('/billing/checkout', requireAuth, admin, paymentLimiter, billing.checkout);
router.post('/billing/verify', requireAuth, admin, paymentLimiter, billing.verifyPayment);

// ---------- School & dashboard ----------
router.get('/school', requireAuth, admin, subscriptionGuard, school.getSchool);
router.patch('/school', requireAuth, admin, subscriptionGuard, school.updateSchool);
router.get('/school/overview', requireAuth, staff, subscriptionGuard, school.getOverview);

// ---------- Academics ----------
router.get('/academics/bootstrap', requireAuth, schoolStaff, subscriptionGuard, academics.bootstrap);
router.post('/academics/sessions', requireAuth, admin, subscriptionGuard, academics.createSession);
router.patch('/academics/sessions/:id', requireAuth, admin, subscriptionGuard, academics.updateSession);
router.delete('/academics/sessions/:id', requireAuth, admin, subscriptionGuard, academics.deleteSession);
router.post('/academics/sessions/:id/set-current', requireAuth, admin, subscriptionGuard, academics.setCurrentSession);
router.post('/academics/terms', requireAuth, admin, subscriptionGuard, academics.createTerm);
router.patch('/academics/terms/:id', requireAuth, admin, subscriptionGuard, academics.updateTerm);
router.delete('/academics/terms/:id', requireAuth, admin, subscriptionGuard, academics.deleteTerm);
router.post('/academics/terms/:id/set-current', requireAuth, admin, subscriptionGuard, academics.setCurrentTerm);
router.post('/academics/classes', requireAuth, admin, subscriptionGuard, academics.createClass);
router.patch('/academics/classes/:id', requireAuth, admin, subscriptionGuard, academics.updateClass);
router.delete('/academics/classes/:id', requireAuth, admin, subscriptionGuard, academics.deleteClass);
router.post('/academics/subjects', requireAuth, admin, subscriptionGuard, academics.createSubject);
router.patch('/academics/subjects/:id', requireAuth, admin, subscriptionGuard, academics.updateSubject);
router.delete('/academics/subjects/:id', requireAuth, admin, subscriptionGuard, academics.deleteSubject);

// ---------- Students ----------
router.get('/students', requireAuth, schoolStaff, subscriptionGuard, people.listStudents);
router.get('/students/:id', requireAuth, staff, subscriptionGuard, people.getStudent);
router.post('/students', requireAuth, admin, subscriptionGuard, people.createStudent);
router.patch('/students/:id', requireAuth, admin, subscriptionGuard, people.updateStudent);
router.delete('/students/:id', requireAuth, admin, subscriptionGuard, people.archiveStudent);

// ---------- Staff ----------
router.get('/staff', requireAuth, admin, subscriptionGuard, people.listStaff);
router.post('/staff', requireAuth, admin, subscriptionGuard, people.createStaff);
router.patch('/staff/:id', requireAuth, admin, subscriptionGuard, people.updateStaff);
router.delete('/staff/:id', requireAuth, admin, subscriptionGuard, people.archiveStaff);

// ---------- Attendance ----------
router.get('/attendance', requireAuth, staff, subscriptionGuard, attendance.getAttendance);
router.post('/attendance', requireAuth, staff, subscriptionGuard, attendance.saveAttendance);

// ---------- Results ----------
router.get('/results/sheet', requireAuth, staff, subscriptionGuard, results.getResultSheet);
router.post('/results/save', requireAuth, staff, subscriptionGuard, results.saveResults);
router.post('/results/publish', requireAuth, admin, subscriptionGuard, results.publishResults);
router.post('/results/unpublish', requireAuth, admin, subscriptionGuard, results.unpublishResults);
router.get('/results/class-report', requireAuth, staff, subscriptionGuard, results.getClassReport);
router.get('/results/report/:studentId', requireAuth, staff, subscriptionGuard, results.getReport);
router.get('/results/terms', requireAuth, staff, subscriptionGuard, results.getTermsForResults);

// ---------- Fees ----------
router.get('/fees/invoices', requireAuth, officeStaff, subscriptionGuard, finance.listInvoices);
router.get('/fees/summary', requireAuth, officeStaff, subscriptionGuard, finance.getFeeOverview);
router.get('/fees/invoices/:id', requireAuth, officeStaff, subscriptionGuard, finance.getInvoice);
router.post('/fees/invoices', requireAuth, officeStaff, subscriptionGuard, finance.createInvoices);
router.post('/fees/invoices/:id/payments', requireAuth, officeStaff, subscriptionGuard, finance.recordPayment);
router.post('/fees/invoices/:id/void', requireAuth, officeStaff, subscriptionGuard, finance.voidInvoice);
router.delete('/fees/invoices/:id', requireAuth, officeStaff, subscriptionGuard, finance.deleteInvoice);

// ---------- Announcements ----------
router.get('/announcements', requireAuth, schoolStaff, subscriptionGuard, announcements.listAnnouncements);
router.post('/announcements', requireAuth, officeStaff, subscriptionGuard, announcements.createAnnouncement);
router.patch('/announcements/:id', requireAuth, officeStaff, subscriptionGuard, announcements.updateAnnouncement);
router.delete('/announcements/:id', requireAuth, officeStaff, subscriptionGuard, announcements.deleteAnnouncement);

export default router;
