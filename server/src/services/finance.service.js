import mongoose from 'mongoose';
import { Invoice } from '../models/index.js';

/**
 * Finance totals for a school term. Used by the fee screens and dashboard so
 * both always report the same numbers.
 */
export async function getFeeSummary(schoolId, termId, { classId } = {}) {
  const baseMatch = {
    school: new mongoose.Types.ObjectId(schoolId),
    ...(termId ? { term: new mongoose.Types.ObjectId(termId) } : {}),
    ...(classId ? { class: new mongoose.Types.ObjectId(classId) } : {}),
  };

  const [totalsRow] = await Invoice.aggregate([
    { $match: { ...baseMatch, status: { $ne: 'void' } } },
    {
      $group: {
        _id: null,
        billed: { $sum: '$total' },
        collected: { $sum: '$amountPaid' },
        invoices: { $sum: 1 },
      },
    },
  ]);

  const statusRows = await Invoice.aggregate([
    { $match: baseMatch },
    {
      $group: {
        _id: '$status',
        count: { $sum: 1 },
        amount: { $sum: '$total' },
        paid: { $sum: '$amountPaid' },
      },
    },
  ]);

  const status = {
    unpaid: { count: 0, amount: 0, paid: 0 },
    partial: { count: 0, amount: 0, paid: 0 },
    paid: { count: 0, amount: 0, paid: 0 },
    void: { count: 0, amount: 0, paid: 0 },
  };
  for (const row of statusRows) {
    if (status[row._id]) {
      status[row._id] = { count: row.count, amount: row.amount, paid: row.paid };
    }
  }

  const billed = Math.round(totalsRow?.billed || 0);
  const collected = Math.round(totalsRow?.collected || 0);
  const outstanding = Math.max(0, billed - collected);

  return {
    billed,
    collected,
    outstanding,
    invoiceCount: totalsRow?.invoices || 0,
    collectionRate: billed > 0 ? Math.round((collected / billed) * 100) : 0,
    status,
  };
}
