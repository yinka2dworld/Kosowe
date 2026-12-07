import { z } from 'zod';
import { Invoice, SchoolClass, Student, Term } from '../models/index.js';
import { ApiError, asyncHandler, escapeRegex, getPagination, listResponse } from '../utils/api.js';
import { getAcademicContext } from '../utils/context.js';
import { getFeeSummary } from '../services/finance.service.js';
import { objectId, optionalText } from '../utils/validation.js';

const invoiceItemSchema = z.object({
  name: z.string().trim().min(1, 'Enter a fee item.').max(120),
  amount: z.coerce.number().min(1, 'Amount must be greater than zero.'),
});

const createInvoiceSchema = z
  .object({
    title: z.string().trim().min(2, 'Enter an invoice title.').max(120),
    items: z.array(invoiceItemSchema).min(1, 'Add at least one fee item.'),
    classId: objectId.optional(),
    studentId: objectId.optional(),
    termId: objectId.optional(),
    dueDate: z.coerce.date().optional().nullable(),
  })
  .refine((data) => Boolean(data.classId) !== Boolean(data.studentId), {
    message: 'Choose either a class or a single student.',
    path: ['classId'],
  });

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Enter the amount paid.'),
  method: z.enum(['cash', 'transfer', 'card', 'paystack', 'other']).default('cash'),
  reference: optionalText(120),
  note: optionalText(240),
  paidAt: z.coerce.date().optional(),
});

async function resolveTerm(schoolId, termId) {
  if (termId) {
    const term = await Term.findOne({ _id: termId, school: schoolId }).populate('session', 'name');
    if (!term) throw new ApiError(404, 'Term not found.');
    return term;
  }
  const { term } = await getAcademicContext(schoolId);
  if (!term) throw new ApiError(400, 'No current term is set. Add one under Academics first.');
  return term;
}

export const listInvoices = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query, { defaultLimit: 25 });
  const query = { school: req.user.school };

  if (req.query.termId) query.term = req.query.termId;
  if (req.query.classId) query.class = req.query.classId;
  if (req.query.status && req.query.status !== 'all') query.status = req.query.status;
  if (req.query.studentId) query.student = req.query.studentId;

  if (req.query.search) {
    const search = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    const studentIds = await Student.find({
      school: req.user.school,
      $or: [{ firstName: search }, { lastName: search }, { admissionNo: search }],
    }).distinct('_id');
    query.student = { $in: studentIds };
  }

  const [items, total] = await Promise.all([
    Invoice.find(query)
      .populate({
        path: 'student',
        select: 'firstName middleName lastName admissionNo class',
        populate: { path: 'class', select: 'name' },
      })
      .populate('term', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Invoice.countDocuments(query),
  ]);

  res.json(listResponse(items, total, page, limit));
});

export const getInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, school: req.user.school })
    .populate('student', 'firstName middleName lastName admissionNo guardian class')
    .populate('class', 'name level arm')
    .populate('session', 'name')
    .populate('term', 'name')
    .populate('payments.recordedBy', 'firstName lastName');

  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  res.json({ invoice });
});

export const getFeeOverview = asyncHandler(async (req, res) => {
  let term = null;
  if (req.query.termId) {
    term = await Term.findOne({ _id: req.query.termId, school: req.user.school }).select(
      'name session'
    );
    if (!term) throw new ApiError(404, 'Term not found.');
  } else {
    const context = await getAcademicContext(req.user.school);
    term = context.term;
  }

  if (req.query.classId) {
    const klass = await SchoolClass.exists({ _id: req.query.classId, school: req.user.school });
    if (!klass) throw new ApiError(404, 'Class not found.');
  }

  const summary = await getFeeSummary(req.user.school, term?._id, {
    classId: req.query.classId,
  });

  res.json({ summary, term });
});

export const createInvoices = asyncHandler(async (req, res) => {
  const data = createInvoiceSchema.parse(req.body);
  const term = await resolveTerm(req.user.school, data.termId);
  const total = Math.round(data.items.reduce((sum, item) => sum + item.amount, 0));

  if (total <= 0) throw new ApiError(400, 'Invoice total must be greater than zero.');

  const common = {
    school: req.user.school,
    session: term.session?._id || term.session,
    term: term._id,
    title: data.title,
    items: data.items,
    total,
    dueDate: data.dueDate || undefined,
  };

  if (data.studentId) {
    const student = await Student.findOne({
      _id: data.studentId,
      school: req.user.school,
      status: 'active',
    });
    if (!student) throw new ApiError(404, 'Active student not found.');

    const exists = await Invoice.exists({
      school: req.user.school,
      student: student._id,
      term: term._id,
      title: data.title,
    });
    if (exists) throw new ApiError(409, 'This student already has this invoice for the term.');

    const invoice = await Invoice.create({
      ...common,
      student: student._id,
      class: student.class,
    });
    return res.status(201).json({ invoice, created: 1, message: 'Invoice created.' });
  }

  const klass = await SchoolClass.findOne({ _id: data.classId, school: req.user.school }).select(
    'name'
  );
  if (!klass) throw new ApiError(404, 'Class not found.');

  const students = await Student.find({
    school: req.user.school,
    class: klass._id,
    status: 'active',
  }).select('_id class');

  if (!students.length) throw new ApiError(400, 'This class has no active students.');

  const studentIds = students.map((student) => student._id);
  const alreadyInvoiced = await Invoice.find({
    school: req.user.school,
    term: term._id,
    title: data.title,
    student: { $in: studentIds },
  }).distinct('student');
  const skipSet = new Set(alreadyInvoiced.map(String));
  const pending = students.filter((student) => !skipSet.has(String(student._id)));

  if (!pending.length) {
    throw new ApiError(409, 'Every active student in this class already has this invoice.');
  }

  const docs = pending.map((student) => ({
    ...common,
    student: student._id,
    class: student.class,
  }));
  const invoices = await Invoice.insertMany(docs);

  res.status(201).json({
    created: invoices.length,
    skipped: students.length - pending.length,
    message: `${invoices.length} invoice(s) created for ${klass.name}.`,
  });
});

export const recordPayment = asyncHandler(async (req, res) => {
  const data = paymentSchema.parse(req.body);
  const invoice = await Invoice.findOne({ _id: req.params.id, school: req.user.school });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status === 'void') throw new ApiError(409, 'This invoice has been voided.');

  const balance = Math.max(0, invoice.total - invoice.amountPaid);
  if (balance <= 0) throw new ApiError(409, 'This invoice is already fully paid.');

  const amount = Math.round(data.amount * 100) / 100;
  if (amount > balance) {
    throw new ApiError(400, `Payment exceeds the outstanding balance of ₦${balance.toLocaleString()}.`);
  }

  invoice.payments.push({
    amount,
    method: data.method,
    reference: data.reference || '',
    note: data.note || '',
    recordedBy: req.user._id,
    paidAt: data.paidAt || new Date(),
  });
  invoice.amountPaid = Math.round((invoice.amountPaid + amount) * 100) / 100;
  invoice.status = invoice.amountPaid >= invoice.total ? 'paid' : 'partial';
  await invoice.save();

  res.json({ invoice, message: 'Payment recorded.' });
});

export const voidInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, school: req.user.school });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.status === 'void') return res.json({ invoice, message: 'Invoice is already void.' });
  if (invoice.amountPaid > 0) {
    throw new ApiError(409, 'This invoice has payments attached and cannot be voided.');
  }
  invoice.status = 'void';
  await invoice.save();
  res.json({ invoice, message: 'Invoice voided.' });
});

export const deleteInvoice = asyncHandler(async (req, res) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, school: req.user.school });
  if (!invoice) throw new ApiError(404, 'Invoice not found.');
  if (invoice.amountPaid > 0) {
    throw new ApiError(409, 'Invoices with recorded payments cannot be deleted. Void it instead.');
  }
  await invoice.deleteOne();
  res.status(204).end();
});
