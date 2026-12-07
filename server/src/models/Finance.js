import mongoose from 'mongoose';
import { baseSchemaOptions } from './common.js';

const invoiceItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const paymentSchema = new mongoose.Schema(
  {
    amount: { type: Number, required: true, min: 1 },
    method: {
      type: String,
      enum: ['cash', 'transfer', 'card', 'paystack', 'other'],
      default: 'cash',
    },
    reference: { type: String, trim: true },
    note: { type: String, trim: true, maxlength: 240 },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const invoiceSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: 'SchoolClass' },
    session: { type: mongoose.Schema.Types.ObjectId, ref: 'AcademicSession', required: true },
    term: { type: mongoose.Schema.Types.ObjectId, ref: 'Term', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    items: { type: [invoiceItemSchema], default: [] },
    total: { type: Number, required: true, min: 1 },
    amountPaid: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['unpaid', 'partial', 'paid', 'void'],
      default: 'unpaid',
      index: true,
    },
    dueDate: Date,
    payments: { type: [paymentSchema], default: [] },
  },
  baseSchemaOptions
);

invoiceSchema.index({ school: 1, student: 1, term: 1, title: 1 }, { unique: true });
invoiceSchema.index({ school: 1, term: 1, status: 1 });
invoiceSchema.index({ school: 1, class: 1, term: 1 });

invoiceSchema.virtual('balance').get(function () {
  return Math.max(0, this.total - this.amountPaid);
});

export const Invoice = mongoose.model('Invoice', invoiceSchema);

const subscriptionPaymentSchema = new mongoose.Schema(
  {
    school: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true, index: true },
    reference: { type: String, required: true, unique: true },
    plan: { type: String, enum: ['growth', 'scale'], required: true },
    billingPeriod: { type: String, enum: ['termly', 'yearly'], required: true },
    amount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed'],
      default: 'pending',
      index: true,
    },
    gateway: { type: String, enum: ['paystack'], default: 'paystack' },
    channel: String,
    paidAt: Date,
    fulfillmentPeriodEnd: Date,
    initiatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  baseSchemaOptions
);

subscriptionPaymentSchema.index({ school: 1, createdAt: -1 });

export const SubscriptionPayment = mongoose.model(
  'SubscriptionPayment',
  subscriptionPaymentSchema
);
