import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CircleDollarSign,
  Download,
  Eye,
  FileText,
  Plus,
  Receipt,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage, getFieldErrors } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorPanel,
  Field,
  Input,
  KeyValue,
  Modal,
  PageHeader,
  Pagination,
  ProgressBar,
  SearchInput,
  Select,
  StatCard,
  Textarea,
} from '../components/ui.jsx';
import {
  cn,
  downloadCsv,
  formatCurrency,
  formatDate,
  formatDateInput,
  formatNumber,
  percent,
  termLabel,
} from '../lib/utils.js';

const invoiceTones = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
  void: 'neutral',
};

const methodOptions = [
  { value: 'cash', label: 'Cash' },
  { value: 'transfer', label: 'Bank transfer' },
  { value: 'card', label: 'Card' },
  { value: 'paystack', label: 'Paystack' },
  { value: 'other', label: 'Other' },
];

function InvoiceCreateModal({ open, onClose, bootstrap }) {
  const queryClient = useQueryClient();
  const classes = bootstrap?.classes || [];
  const terms = bootstrap?.terms || [];
  const currentTermId = bootstrap?.current?.term?.id || '';
  const [form, setForm] = useState({
    title: '',
    targetType: 'class',
    classId: '',
    studentId: '',
    termId: '',
    dueDate: '',
    items: [{ name: 'Tuition', amount: '' }],
  });
  const [studentSearch, setStudentSearch] = useState('');
  const deferredStudentSearch = useDeferredValue(studentSearch);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setForm({
      title: '',
      targetType: 'class',
      classId: classes[0]?.id || '',
      studentId: '',
      termId: currentTermId,
      dueDate: '',
      items: [{ name: 'Tuition', amount: '' }],
    });
    setSelectedStudent(null);
    setStudentSearch('');
    setError('');
    setFieldErrors({});
  }, [open, classes, currentTermId]);

  const studentQuery = useQuery({
    queryKey: ['student-search', deferredStudentSearch],
    queryFn: () =>
      api
        .get('/students', {
          params: { search: deferredStudentSearch, status: 'active', limit: 8 },
        })
        .then((response) => response.data),
    enabled: open && form.targetType === 'student' && deferredStudentSearch.trim().length >= 2,
  });

  const total = useMemo(
    () => form.items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    [form.items]
  );

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  function updateItem(index, field, value) {
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      ),
    }));
  }

  function addItem() {
    setForm((previous) => ({
      ...previous,
      items: [...previous.items, { name: '', amount: '' }],
    }));
  }

  function removeItem(index) {
    setForm((previous) => ({
      ...previous,
      items:
        previous.items.length === 1
          ? previous.items
          : previous.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    const items = form.items
      .filter((item) => item.name.trim() && Number(item.amount) > 0)
      .map((item) => ({ name: item.name.trim(), amount: Number(item.amount) }));

    if (!form.title.trim()) {
      setError('Enter an invoice title.');
      return;
    }
    if (!items.length) {
      setError('Add at least one fee item with an amount.');
      return;
    }
    if (form.targetType === 'student' && !form.studentId) {
      setError('Select the student to invoice.');
      return;
    }
    if (form.targetType === 'class' && !form.classId) {
      setError('Select the class to invoice.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        items,
        termId: form.termId || undefined,
      };
      if (form.targetType === 'student') payload.studentId = form.studentId;
      else payload.classId = form.classId;
      if (form.dueDate) payload.dueDate = form.dueDate;

      const { data } = await api.post('/fees/invoices', payload);
      toast.success(data.message || 'Invoice created.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['invoices'] }),
        queryClient.invalidateQueries({ queryKey: ['fee-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      onClose();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  const className = classes.find((klass) => klass.id === form.classId)?.name;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create an invoice"
      description="Invoice a whole class at once or a single student. Duplicate invoices for the same term are skipped."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="invoice-form" loading={submitting}>
            Create invoice{total > 0 ? ` · ${formatCurrency(total)}` : ''}
          </Button>
        </>
      }
    >
      <form id="invoice-form" onSubmit={handleSubmit} className="space-y-5">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Invoice title" htmlFor="invoiceTitle" className="sm:col-span-2" required>
            <Input
              id="invoiceTitle"
              required
              value={form.title}
              onChange={update('title')}
              placeholder="Enter invoice title"
            />
          </Field>
          <Field label="Term" htmlFor="invoiceTerm" required>
            <Select id="invoiceTerm" required value={form.termId} onChange={update('termId')}>
              {terms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name}
                  {term.id === currentTermId ? ' (current)' : ''}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Due date" htmlFor="invoiceDue" hint="Optional.">
            <Input
              id="invoiceDue"
              type="date"
              value={form.dueDate}
              onChange={update('dueDate')}
            />
          </Field>
        </div>

        <section className="border-t border-slate-100 pt-5">
          <p className="mb-2 text-[13px] font-semibold text-slate-700">Who is this invoice for?</p>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() =>
                setForm((previous) => ({
                  ...previous,
                  targetType: 'class',
                  studentId: '',
                }))
              }
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[12px] font-semibold transition',
                form.targetType === 'class'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              )}
            >
              <Users className="h-3.5 w-3.5" /> Entire class
            </button>
            <button
              type="button"
              onClick={() =>
                setForm((previous) => ({
                  ...previous,
                  targetType: 'student',
                  classId: '',
                }))
              }
              className={cn(
                'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-[12px] font-semibold transition',
                form.targetType === 'student'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              )}
            >
              <Receipt className="h-3.5 w-3.5" /> One student
            </button>
          </div>

          {form.targetType === 'class' ? (
            <div className="mt-4">
              <Field label="Class" htmlFor="invoiceClass" required>
                <Select id="invoiceClass" value={form.classId} onChange={update('classId')}>
                  <option value="">Select a class</option>
                  {classes.map((klass) => (
                    <option key={klass.id} value={klass.id}>
                      {klass.name} ({klass.studentCount || 0} students)
                    </option>
                  ))}
                </Select>
              </Field>
              {className ? (
                <p className="mt-2 text-[11px] text-slate-500">
                  An invoice will be created for every active student in {className}. Existing
                  invoices with the same title and term are skipped.
                </p>
              ) : null}
            </div>
          ) : (
            <div className="mt-4">
              <Field label="Student" htmlFor="invoiceStudentSearch" required>
                {selectedStudent ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3.5 py-2.5">
                    <div>
                      <p className="text-[12.5px] font-semibold text-brand-900">
                        {selectedStudent.fullName || `${selectedStudent.firstName} ${selectedStudent.lastName}`}
                      </p>
                      <p className="text-[10.5px] text-brand-800/60">
                        {selectedStudent.admissionNo} · {selectedStudent.class?.name || 'No class'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudent(null);
                        setForm((previous) => ({ ...previous, studentId: '' }));
                        setStudentSearch('');
                      }}
                      className="rounded-lg p-1.5 text-brand-700/60 hover:bg-brand-100 hover:text-brand-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <SearchInput
                      id="invoiceStudentSearch"
                      placeholder="Search by name or admission number"
                      value={studentSearch}
                      onChange={(event) => setStudentSearch(event.target.value)}
                    />
                    {deferredStudentSearch.trim().length >= 2 ? (
                      <div className="mt-1.5 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                        {studentQuery.isLoading ? (
                          <p className="px-3.5 py-3 text-[11px] text-slate-400">Searching…</p>
                        ) : studentQuery.data?.items?.length ? (
                          studentQuery.data.items.map((student) => (
                            <button
                              key={student.id}
                              type="button"
                              onClick={() => {
                                setSelectedStudent(student);
                                setForm((previous) => ({ ...previous, studentId: student.id }));
                              }}
                              className="flex w-full items-center justify-between gap-2 border-b border-slate-50 px-3.5 py-2.5 text-left transition last:border-0 hover:bg-slate-50"
                            >
                              <span>
                                <span className="block text-[12px] font-semibold text-slate-800">
                                  {student.firstName} {student.lastName}
                                </span>
                                <span className="block text-[10px] text-slate-400">
                                  {student.admissionNo}
                                </span>
                              </span>
                              <span className="text-[10px] font-semibold text-slate-500">
                                {student.class?.name || 'No class'}
                              </span>
                            </button>
                          ))
                        ) : (
                          <p className="px-3.5 py-3 text-[11px] text-slate-400">No matching students.</p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[10.5px] text-slate-400">
                        Type at least 2 characters to search.
                      </p>
                    )}
                  </>
                )}
              </Field>
            </div>
          )}
        </section>

        <section className="border-t border-slate-100 pt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-semibold text-slate-700">Fee items</p>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:text-brand-800"
            >
              <Plus className="h-3.5 w-3.5" /> Add item
            </button>
          </div>
          <div className="space-y-2">
            {form.items.map((item, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  placeholder={`Enter item ${index + 1} name`}
                  value={item.name}
                  onChange={(event) => updateItem(index, 'name', event.target.value)}
                />
                <div className="relative w-40 shrink-0">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-slate-400">
                    ₦
                  </span>
                  <Input
                    type="number"
                    min={1}
                    placeholder="0"
                    className="pl-7 text-right"
                    value={item.amount}
                    onChange={(event) => updateItem(index, 'amount', event.target.value)}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                  disabled={form.items.length === 1}
                  className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                  aria-label="Remove item"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
            <span className="text-[12px] font-semibold text-slate-500">Invoice total</span>
            <span className="text-lg font-display font-bold text-slate-900">{formatCurrency(total)}</span>
          </div>
        </section>
      </form>
    </Modal>
  );
}

function PaymentModal({ open, onClose, invoice }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    amount: '',
    method: 'cash',
    reference: '',
    note: '',
    paidAt: formatDateInput(),
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const balance = invoice ? Math.max(0, invoice.total - invoice.amountPaid) : 0;

  useEffect(() => {
    if (!open || !invoice) return;
    setForm({
      amount: String(balance || ''),
      method: 'cash',
      reference: '',
      note: '',
      paidAt: formatDateInput(),
    });
    setError('');
    setFieldErrors({});
  }, [open, invoice, balance]);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        amount: Number(form.amount),
        method: form.method,
        reference: form.reference,
        note: form.note,
        paidAt: form.paidAt || undefined,
      };
      const { data } = await api.post(`/fees/invoices/${invoice.id}/payments`, payload);
      toast.success(data.message || 'Payment recorded.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['invoices'] }),
        queryClient.invalidateQueries({ queryKey: ['fee-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['invoice', invoice.id] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['student'] }),
      ]);
      onClose();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record a payment"
      description={
        invoice
          ? `${invoice.student?.firstName || ''} ${invoice.student?.lastName || ''} · ${invoice.title} · Balance ${formatCurrency(balance)}`
          : ''
      }
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="payment-form" loading={submitting} disabled={!balance}>
            Record payment
          </Button>
        </>
      }
    >
      <form id="payment-form" onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount" htmlFor="paymentAmount" required error={fieldErrors.amount}>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-slate-400">
                ₦
              </span>
              <Input
                id="paymentAmount"
                type="number"
                min={0.01}
                max={balance}
                step="0.01"
                required
                className="pl-7"
                value={form.amount}
                onChange={update('amount')}
              />
            </div>
          </Field>
          <Field label="Payment method" htmlFor="paymentMethod">
            <Select id="paymentMethod" value={form.method} onChange={update('method')}>
              {methodOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Payment date" htmlFor="paymentDate">
            <Input
              id="paymentDate"
              type="date"
              value={form.paidAt}
              max={formatDateInput()}
              onChange={update('paidAt')}
            />
          </Field>
          <Field label="Reference" htmlFor="paymentReference" hint="Bank/transfer reference, optional.">
            <Input
              id="paymentReference"
              value={form.reference}
              onChange={update('reference')}
              placeholder="Enter payment reference"
            />
          </Field>
          <Field label="Note" htmlFor="paymentNote" className="sm:col-span-2">
            <Textarea
              id="paymentNote"
              rows={2}
              value={form.note}
              onChange={update('note')}
              placeholder="Optional note for the bursar's record"
            />
          </Field>
        </div>
        {balance > 0 ? (
          <button
            type="button"
            onClick={() => setForm((previous) => ({ ...previous, amount: String(balance) }))}
            className="text-[11px] font-bold text-brand-700 hover:text-brand-800"
          >
            Pay full balance · {formatCurrency(balance)}
          </button>
        ) : null}
      </form>
    </Modal>
  );
}

function InvoiceDetailModal({ invoiceId, onClose, onRecordPayment, onVoid, onDelete }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['invoice', invoiceId],
    queryFn: () => api.get(`/fees/invoices/${invoiceId}`).then((response) => response.data),
    enabled: Boolean(invoiceId),
  });

  const invoice = data?.invoice;
  const balance = invoice ? Math.max(0, invoice.total - invoice.amountPaid) : 0;

  return (
    <Modal
      open={Boolean(invoiceId)}
      onClose={onClose}
      title={invoice ? invoice.title : 'Invoice details'}
      description={invoice ? `${invoice.student?.firstName || ''} ${invoice.student?.lastName || ''} · ${invoice.student?.admissionNo || ''}` : ''}
      size="lg"
      footer={
        invoice ? (
          <>
            {invoice.amountPaid === 0 && invoice.status !== 'void' ? (
              <>
                <Button variant="danger-soft" size="sm" onClick={() => onVoid(invoice)}>
                  <Ban className="h-3.5 w-3.5" /> Void
                </Button>
                <Button variant="danger-soft" size="sm" onClick={() => onDelete(invoice)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
              </>
            ) : null}
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            {balance > 0 && invoice.status !== 'void' ? (
              <Button onClick={() => onRecordPayment(invoice)}>
                <CircleDollarSign className="h-4 w-4" /> Record payment
              </Button>
            ) : null}
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      {isLoading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading invoice…</div>
      ) : isError ? (
        <ErrorPanel message={getErrorMessage(error)} onRetry={refetch} />
      ) : invoice ? (
        <div className="space-y-5">
          <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status</p>
              <div className="mt-1">
                <Badge tone={invoiceTones[invoice.status] || 'neutral'} dot>
                  {invoice.status}
                </Badge>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Term</p>
              <p className="mt-1 text-[12px] font-semibold text-slate-800">
                {termLabel(invoice.term)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Due date</p>
              <p className="mt-1 text-[12px] font-semibold text-slate-800">
                {formatDate(invoice.dueDate)}
              </p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Fee breakdown
            </p>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="data-table">
                <tbody>
                  {invoice.items.map((item, index) => (
                    <tr key={index}>
                      <td className="text-[12.5px] font-medium text-slate-700">{item.name}</td>
                      <td className="text-right text-[12.5px] font-semibold text-slate-800">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50">
                    <td className="text-[12px] font-bold uppercase tracking-wide text-slate-500">
                      Total
                    </td>
                    <td className="text-right text-[14px] font-display font-bold text-slate-900">
                      {formatCurrency(invoice.total)}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-[12px] font-semibold text-violet-700">Paid</td>
                    <td className="text-right text-[12.5px] font-bold text-violet-700">
                      {formatCurrency(invoice.amountPaid)}
                    </td>
                  </tr>
                  <tr>
                    <td className="text-[12px] font-semibold text-rose-700">Balance</td>
                    <td className="text-right text-[13px] font-display font-bold text-rose-700">
                      {formatCurrency(balance)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Payment history
            </p>
            {invoice.payments?.length ? (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th>Recorded by</th>
                      <th className="text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.payments.map((payment) => (
                      <tr key={payment._id || payment.paidAt}>
                        <td className="text-[11.5px] text-slate-500">{formatDate(payment.paidAt)}</td>
                        <td className="text-[11.5px] capitalize text-slate-600">{payment.method}</td>
                        <td className="text-[11.5px] text-slate-500">{payment.reference || '—'}</td>
                        <td className="text-[11.5px] text-slate-500">
                          {payment.recordedBy
                            ? `${payment.recordedBy.firstName || ''} ${payment.recordedBy.lastName || ''}`.trim()
                            : '—'}
                        </td>
                        <td className="text-right text-[12px] font-bold text-slate-800">
                          {formatCurrency(payment.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-[12px] text-slate-500">
                No payments recorded yet.
              </p>
            )}
          </div>

          {invoice.student?.guardian?.name ? (
            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Guardian
              </p>
              <div className="grid gap-1 sm:grid-cols-2">
                <KeyValue label="Name" value={invoice.student.guardian.name} />
                <KeyValue label="Phone" value={invoice.student.guardian.phone} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}

export default function Fees() {
  const { refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [classFilter, setClassFilter] = useState('');
  const [termFilter, setTermFilter] = useState('current');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [voidTarget, setVoidTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, classFilter, termFilter, statusFilter]);

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
    staleTime: 60_000,
  });

  const termId = termFilter === 'current' ? undefined : termFilter;
  const classes = bootstrapQuery.data?.classes || [];
  const terms = bootstrapQuery.data?.terms || [];
  const currentTerm = bootstrapQuery.data?.current?.term;

  const summaryQuery = useQuery({
    queryKey: ['fee-summary', termId || 'current', classFilter || 'all'],
    queryFn: () =>
      api
        .get('/fees/summary', {
          params: { termId, classId: classFilter || undefined },
        })
        .then((response) => response.data),
  });

  const invoicesQuery = useQuery({
    queryKey: ['invoices', { page, search: deferredSearch, classFilter, termId, statusFilter }],
    queryFn: () =>
      api
        .get('/fees/invoices', {
          params: {
            page,
            limit: 20,
            search: deferredSearch || undefined,
            classId: classFilter || undefined,
            termId,
            status: statusFilter === 'all' ? undefined : statusFilter,
          },
        })
        .then((response) => response.data),
  });

  const summary = summaryQuery.data?.summary;
  const data = invoicesQuery.data;
  const invoices = data?.items || [];

  async function runAction(target, endpoint, successMessage) {
    setActionLoading(true);
    try {
      await api.post(endpoint);
      toast.success(successMessage);
      setVoidTarget(null);
      setDetailId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['invoices'] }),
        queryClient.invalidateQueries({ queryKey: ['fee-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  }

  async function deleteInvoice() {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      await api.delete(`/fees/invoices/${deleteTarget.id}`);
      toast.success('Invoice deleted.');
      setDeleteTarget(null);
      setDetailId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['invoices'] }),
        queryClient.invalidateQueries({ queryKey: ['fee-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  }

  async function exportInvoices() {
    setExporting(true);
    try {
      const { data: exportData } = await api.get('/fees/invoices', {
        params: {
          limit: 100,
          search: deferredSearch || undefined,
          classId: classFilter || undefined,
          termId,
          status: statusFilter === 'all' ? undefined : statusFilter,
        },
      });
      downloadCsv(
        `kosowe-invoices-${formatDateInput()}.csv`,
        (exportData.items || []).map((invoice) => ({
          Student: `${invoice.student?.firstName || ''} ${invoice.student?.lastName || ''}`.trim(),
          'Admission number': invoice.student?.admissionNo || '',
          Class: invoice.student?.class?.name || '',
          Invoice: invoice.title,
          Total: invoice.total,
          Paid: invoice.amountPaid,
          Balance: invoice.total - invoice.amountPaid,
          Status: invoice.status,
          'Due date': formatDate(invoice.dueDate),
        }))
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Finance"
        title="Fees & invoices"
        description="Bill classes or individual students, record payments and track outstanding fees."
        actions={
          <>
            <Button variant="secondary" onClick={exportInvoices} loading={exporting}>
              <Download className="h-4 w-4" /> Export CSV
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> New invoice
            </Button>
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total billed"
          value={formatCurrency(summary?.billed)}
          hint={termLabel(summaryQuery.data?.term || currentTerm)}
          icon={FileText}
          tone="violet"
        />
        <StatCard
          label="Collected"
          value={formatCurrency(summary?.collected)}
          hint={`${summary?.collectionRate || 0}% of billed`}
          icon={Wallet}
          tone="violet"
        />
        <StatCard
          label="Outstanding"
          value={formatCurrency(summary?.outstanding)}
          hint={`${summary?.status?.unpaid?.count || 0} unpaid · ${summary?.status?.partial?.count || 0} partial`}
          icon={Receipt}
          tone="rose"
        />
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[13px] font-semibold text-slate-500">Collection progress</p>
              <p className="mt-2 text-2xl font-display font-bold tracking-tight text-slate-900">
                {summary?.collectionRate || 0}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {summary?.invoiceCount || 0} invoice{summary?.invoiceCount === 1 ? '' : 's'}
              </p>
            </div>
            <span className="rounded-xl bg-brand-50 p-2.5 text-brand-700">
              <CircleDollarSign className="h-5 w-5" />
            </span>
          </div>
          <ProgressBar value={summary?.collectionRate || 0} className="mt-3 h-1.5" />
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 xl:flex-row xl:items-center xl:justify-between">
          <SearchInput
            className="w-full xl:max-w-xs"
            placeholder="Search student name or admission no"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="h-9 w-auto min-w-[150px] text-[12px]"
              value={termFilter}
              onChange={(event) => setTermFilter(event.target.value)}
            >
              <option value="current">Current term</option>
              {terms.map((term) => (
                <option key={term.id} value={term.id}>
                  {term.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-auto min-w-[130px] text-[12px]"
              value={classFilter}
              onChange={(event) => setClassFilter(event.target.value)}
            >
              <option value="">All classes</option>
              {classes.map((klass) => (
                <option key={klass.id} value={klass.id}>
                  {klass.name}
                </option>
              ))}
            </Select>
            <Select
              className="h-9 w-auto min-w-[120px] text-[12px]"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="void">Void</option>
            </Select>
            <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500">
              {formatNumber(data?.pagination?.total || 0)} invoice
              {data?.pagination?.total === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {invoicesQuery.isError ? (
          <div className="p-4">
            <ErrorPanel message={getErrorMessage(invoicesQuery.error)} onRetry={invoicesQuery.refetch} />
          </div>
        ) : invoicesQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4, 5].map((key) => (
              <div key={key} className="flex animate-pulse items-center gap-4">
                <div className="h-9 w-9 rounded-full bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-44 rounded bg-slate-100" />
                  <div className="h-2.5 w-28 rounded bg-slate-50" />
                </div>
                <div className="h-6 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : invoices.length ? (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Invoice</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Balance</th>
                    <th>Due</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => {
                    const balance = Math.max(0, invoice.total - invoice.amountPaid);
                    return (
                      <tr
                        key={invoice.id}
                        className="cursor-pointer"
                        onClick={() => setDetailId(invoice.id)}
                      >
                        <td>
                          <p className="whitespace-nowrap text-[12.5px] font-semibold text-slate-800">
                            {invoice.student?.firstName} {invoice.student?.lastName}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {invoice.student?.admissionNo} · {invoice.student?.class?.name || '—'}
                          </p>
                        </td>
                        <td>
                          <p className="max-w-[200px] truncate text-[12px] font-medium text-slate-700">
                            {invoice.title}
                          </p>
                          <p className="text-[10px] text-slate-400">{(invoice.items || []).length} item(s)</p>
                        </td>
                        <td className="text-[12px] font-semibold text-slate-700">
                          {formatCurrency(invoice.total)}
                        </td>
                        <td className="text-[12px] font-semibold text-violet-700">
                          {formatCurrency(invoice.amountPaid)}
                        </td>
                        <td className="text-[12px] font-bold text-slate-800">
                          {formatCurrency(balance)}
                        </td>
                        <td className="text-[11.5px] text-slate-500">{formatDate(invoice.dueDate)}</td>
                        <td>
                          <Badge tone={invoiceTones[invoice.status] || 'neutral'} dot>
                            {invoice.status}
                          </Badge>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            {balance > 0 && invoice.status !== 'void' ? (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setPaymentInvoice(invoice);
                                }}
                                className="rounded-lg p-2 text-slate-400 transition hover:bg-violet-50 hover:text-violet-700"
                                title="Record payment"
                              >
                                <CircleDollarSign className="h-4 w-4" />
                              </button>
                            ) : null}
                            <Eye className="h-4 w-4 text-slate-300" />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.pagination.page}
              pages={data.pagination.pages}
              total={data.pagination.total}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState
            icon={Wallet}
            title={search || classFilter || statusFilter !== 'all' ? 'No invoices match' : 'No invoices yet'}
            description={
              search || classFilter || statusFilter !== 'all'
                ? 'Try a different term, class or status filter.'
                : 'Bill your first class or student to start tracking fees.'
            }
            action={
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> New invoice
              </Button>
            }
            className="py-14"
          />
        )}
      </Card>

      <InvoiceCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        bootstrap={bootstrapQuery.data}
      />

      <PaymentModal
        open={Boolean(paymentInvoice)}
        onClose={() => setPaymentInvoice(null)}
        invoice={paymentInvoice}
      />

      <InvoiceDetailModal
        invoiceId={detailId}
        onClose={() => setDetailId(null)}
        onRecordPayment={(invoice) => {
          setDetailId(null);
          setPaymentInvoice(invoice);
        }}
        onVoid={(invoice) => setVoidTarget(invoice)}
        onDelete={(invoice) => setDeleteTarget(invoice)}
      />

      <ConfirmDialog
        open={Boolean(voidTarget)}
        onClose={() => setVoidTarget(null)}
        onConfirm={() =>
          runAction(voidTarget, `/fees/invoices/${voidTarget?.id}/void`, 'Invoice voided.')
        }
        title="Void this invoice?"
        description="Voiding keeps the invoice on record but removes it from fee totals. This cannot be undone."
        confirmLabel="Void invoice"
        danger
        loading={actionLoading}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteInvoice}
        title="Delete this invoice?"
        description="Only invoices without payments can be deleted. This action cannot be undone."
        confirmLabel="Delete invoice"
        danger
        loading={actionLoading}
      />
    </div>
  );
}
