import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArrowLeft,
  BookOpen,
  CalendarCheck2,
  ChevronRight,
  ClipboardList,
  FileText,
  Mail,
  MapPin,
  Phone,
  Plus,
  Receipt,
  UserRound,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorPanel,
  KeyValue,
  PageHeader,
  ProgressBar,
  StatCard,
} from '../components/ui.jsx';
import { StudentFormModal } from '../components/StudentFormModal.jsx';
import { ReportCardModal } from '../components/ReportCard.jsx';
import {
  cn,
  formatCurrency,
  formatDate,
  formatNumber,
  percent,
  statusLabel,
  termLabel,
} from '../lib/utils.js';

const statusTones = {
  active: 'success',
  graduated: 'info',
  withdrawn: 'neutral',
  suspended: 'danger',
};

const attendanceTones = {
  present: 'success',
  absent: 'danger',
  late: 'warning',
  excused: 'info',
};

const invoiceTones = {
  paid: 'success',
  partial: 'warning',
  unpaid: 'danger',
  void: 'neutral',
};

function ProfileTabs({ tabs, value, onChange }) {
  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-200">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={cn(
            'relative flex shrink-0 items-center gap-2 px-4 py-3 text-[13px] font-semibold transition',
            value === tab.value ? 'text-brand-800' : 'text-slate-500 hover:text-slate-800'
          )}
        >
          <tab.icon className="h-4 w-4" />
          {tab.label}
          {value === tab.value ? (
            <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-700" />
          ) : null}
        </button>
      ))}
    </div>
  );
}

export default function StudentProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const detailQuery = useQuery({
    queryKey: ['student', id],
    queryFn: () => api.get(`/students/${id}`).then((response) => response.data),
  });

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
    staleTime: 60_000,
    enabled: isAdmin,
  });

  const data = detailQuery.data;
  const student = data?.student;
  const attendance = data?.attendance || { summary: {}, records: [] };
  const results = data?.results || [];
  const fees = data?.fees;
  const term = data?.current?.term;

  const tabs = useMemo(() => {
    const base = [
      { value: 'overview', label: 'Overview', icon: UserRound },
      { value: 'attendance', label: 'Attendance', icon: CalendarCheck2 },
      { value: 'results', label: 'Results', icon: ClipboardList },
    ];
    if (isAdmin) base.push({ value: 'fees', label: 'Fees', icon: Wallet });
    return base;
  }, [isAdmin]);

  async function archiveStudent() {
    setArchiving(true);
    try {
      await api.delete(`/students/${id}`);
      toast.success('Student archived. Their records are preserved.');
      await queryClient.invalidateQueries({ queryKey: ['students'] });
      await queryClient.invalidateQueries({ queryKey: ['overview'] });
      navigate('/students');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setArchiving(false);
      setArchiveOpen(false);
    }
  }

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-200/70" />
        <Card className="h-44 animate-pulse bg-slate-100/80" />
        <Card className="h-72 animate-pulse bg-slate-100/80" />
      </div>
    );
  }

  if (detailQuery.isError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Student profile" />
        <ErrorPanel message={getErrorMessage(detailQuery.error)} onRetry={detailQuery.refetch} />
      </div>
    );
  }

  const summary = attendance.summary || {};
  const feeSummary = fees?.summary;

  return (
    <div>
      <Link
        to="/students"
        className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-semibold text-slate-500 transition hover:text-brand-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to students
      </Link>

      <PageHeader
        eyebrow={student.admissionNo}
        title={student.fullName || `${student.firstName} ${student.lastName}`}
        description={`${student.class?.name || 'No class'} · Admitted ${formatDate(student.admissionDate)}`}
        actions={
          <>
            {isAdmin ? (
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                Edit record
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => setReportOpen(true)}>
              <FileText className="h-4 w-4" /> Report card
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="relative bg-brand-950 px-5 py-6 text-white sm:px-7">
          <div className="pointer-events-none absolute inset-0 auth-pattern opacity-40" />
          <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar
                firstName={student.firstName}
                lastName={student.lastName}
                src={student.photoUrl}
                size="xl"
                className="ring-white/15"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-display font-bold tracking-tight">
                    {student.firstName} {student.middleName} {student.lastName}
                  </h2>
                  <Badge tone={statusTones[student.status] || 'neutral'} dot>
                    {student.status}
                  </Badge>
                </div>
                <p className="mt-1 text-[12px] text-brand-100/70">
                  {student.class?.name || 'No class'} · {student.gender === 'female' ? 'Female' : 'Male'}
                  {student.house ? ` · ${student.house} house` : ''}
                </p>
              </div>
            </div>
            {isAdmin ? (
              <div className="flex shrink-0 flex-wrap gap-2">
                {student.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => setArchiveOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-[12px] font-semibold text-white/80 transition hover:bg-white/10 hover:text-white"
                  >
                    <Archive className="h-3.5 w-3.5" /> Archive
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <ProfileTabs tabs={tabs} value={tab} onChange={setTab} />

        <div className="p-5 sm:p-6">
          {tab === 'overview' ? (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-6">
                <section>
                  <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    Personal information
                  </h3>
                  <div className="grid gap-x-6 sm:grid-cols-2">
                    <KeyValue label="Admission number" value={student.admissionNo} />
                    <KeyValue label="Class" value={student.class?.name} />
                    <KeyValue label="Date of birth" value={formatDate(student.dateOfBirth)} />
                    <KeyValue label="Gender" value={student.gender} />
                    <KeyValue label="House" value={student.house} />
                    <KeyValue label="Enrollment status" value={statusLabel(student.status)} />
                    <KeyValue label="Home address" value={student.address} className="sm:col-span-2" />
                    <KeyValue
                      label="Medical notes"
                      value={student.medicalNotes}
                      className="sm:col-span-2"
                    />
                  </div>
                </section>

                <section className="border-t border-slate-100 pt-5">
                  <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    Parent / guardian
                  </h3>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          {student.guardian?.name || 'No guardian recorded'}
                        </p>
                        <p className="mt-0.5 text-[11px] capitalize text-slate-500">
                          {student.guardian?.relationship || 'Guardian'}
                          {student.guardian?.occupation ? ` · ${student.guardian.occupation}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-2 text-[12px] text-slate-600 sm:grid-cols-2">
                      <span className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {student.guardian?.phone || 'No phone number'}
                      </span>
                      <span className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        {student.guardian?.email || 'No email address'}
                      </span>
                      <span className="flex items-center gap-2 sm:col-span-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {student.guardian?.address || 'No guardian address'}
                      </span>
                    </div>
                  </div>
                </section>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Attendance
                    </p>
                    <p className="mt-1 text-xl font-display font-bold text-slate-900">
                      {summary.rate || 0}%
                    </p>
                    <ProgressBar value={summary.rate || 0} className="mt-2 h-1.5" />
                    <p className="mt-1.5 text-[10px] text-slate-500">{termLabel(term)}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Average score
                    </p>
                    <p className="mt-1 text-xl font-display font-bold text-slate-900">
                      {results.length
                        ? `${Math.round(results.reduce((sum, row) => sum + row.total, 0) / results.length)}%`
                        : '—'}
                    </p>
                    <p className="mt-2.5 text-[10px] text-slate-500">
                      {results.length} subject{results.length === 1 ? '' : 's'} recorded
                    </p>
                  </div>
                </div>

                {isAdmin && feeSummary ? (
                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Fees this term
                      </p>
                      <Wallet className="h-4 w-4 text-slate-300" />
                    </div>
                    <p className="mt-1 text-xl font-display font-bold text-slate-900">
                      {formatCurrency(feeSummary.outstanding)}
                      <span className="ml-1 text-[10px] font-semibold text-slate-400">outstanding</span>
                    </p>
                    <div className="mt-2.5 space-y-1.5 text-[11px]">
                      <div className="flex justify-between text-slate-500">
                        <span>Billed</span>
                        <span className="font-semibold text-slate-700">
                          {formatCurrency(feeSummary.billed)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>Paid</span>
                        <span className="font-semibold text-violet-700">
                          {formatCurrency(feeSummary.paid)}
                        </span>
                      </div>
                    </div>
                    <Link
                      to="/fees"
                      className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:bg-slate-100"
                    >
                      Open fee ledger <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : null}

                <div className="rounded-xl bg-brand-50 p-4">
                  <p className="text-[11px] font-bold text-brand-900">Current academic calendar</p>
                  <p className="mt-1 text-[12px] text-brand-800/70">
                    {termLabel(term)}
                    {data.current?.session ? ` · ${data.current.session.name}` : ''}
                  </p>
                  <p className="mt-2 text-[10.5px] leading-5 text-brand-800/60">
                    Results and attendance shown on this profile are for the current term only. Past
                    records are preserved automatically.
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'attendance' ? (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Present"
                  value={formatNumber(summary.present || 0)}
                  icon={CalendarCheck2}
                  tone="violet"
                />
                <StatCard
                  label="Absent"
                  value={formatNumber(summary.absent || 0)}
                  icon={CalendarCheck2}
                  tone="rose"
                />
                <StatCard
                  label="Late"
                  value={formatNumber(summary.late || 0)}
                  icon={CalendarCheck2}
                  tone="amber"
                />
                <StatCard
                  label="Attendance rate"
                  value={`${summary.rate || 0}%`}
                  hint={`${summary.total || 0} school days recorded`}
                  icon={BookOpen}
                  tone="brand"
                />
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Recent attendance
                  </p>
                  <span className="text-[10px] text-slate-400">{termLabel(term)}</span>
                </div>
                {attendance.records?.length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Status</th>
                          <th>Remark</th>
                        </tr>
                      </thead>
                      <tbody>
                        {attendance.records.map((record) => (
                          <tr key={String(record.date)}>
                            <td className="font-medium text-slate-700">
                              {formatDate(record.date, { weekday: 'short' })}
                            </td>
                            <td>
                              <Badge tone={attendanceTones[record.status] || 'neutral'} dot>
                                {record.status}
                              </Badge>
                            </td>
                            <td className="text-slate-500">{record.remark || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    icon={CalendarCheck2}
                    title="No attendance recorded"
                    description="Attendance marked by teachers will appear here."
                    className="py-10"
                  />
                )}
              </div>
            </div>
          ) : null}

          {tab === 'results' ? (
            <div className="space-y-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Current term results</h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">{termLabel(term)}</p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => setReportOpen(true)}>
                  <FileText className="h-3.5 w-3.5" /> Full report card
                </Button>
              </div>

              {results.length ? (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Subject</th>
                          <th>CA1</th>
                          <th>CA2</th>
                          <th>Exam</th>
                          <th>Total</th>
                          <th>Grade</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {results.map((result) => (
                          <tr key={result.id}>
                            <td>
                              <p className="text-[13px] font-semibold text-slate-800">
                                {result.subject?.name || 'Subject'}
                              </p>
                              <p className="text-[10px] text-slate-400">{result.subject?.code}</p>
                            </td>
                            <td className="text-slate-600">{result.scores?.ca1 ?? 0}</td>
                            <td className="text-slate-600">{result.scores?.ca2 ?? 0}</td>
                            <td className="text-slate-600">{result.scores?.exam ?? 0}</td>
                            <td className="font-bold text-slate-800">{result.total}</td>
                            <td>
                              <span className="font-display font-bold text-brand-800">{result.grade || '—'}</span>
                            </td>
                            <td>
                              <Badge tone={result.status === 'published' ? 'success' : 'warning'} dot>
                                {result.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No results for this term"
                  description="Published results will appear here once teachers submit and publish scores."
                  className="py-10"
                />
              )}
            </div>
          ) : null}

          {tab === 'fees' && isAdmin ? (
            <div className="space-y-5">
              {feeSummary ? (
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatCard
                    label="Total billed"
                    value={formatCurrency(feeSummary.billed)}
                    icon={Receipt}
                    tone="violet"
                  />
                  <StatCard
                    label="Amount paid"
                    value={formatCurrency(feeSummary.paid)}
                    icon={Wallet}
                    tone="violet"
                  />
                  <StatCard
                    label="Outstanding"
                    value={formatCurrency(feeSummary.outstanding)}
                    icon={Receipt}
                    tone="rose"
                  />
                </div>
              ) : null}

              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Invoices this term
                  </p>
                  <Link to="/fees" className="text-[11px] font-bold text-brand-700 hover:text-brand-800">
                    Open fees
                  </Link>
                </div>
                {fees?.invoices?.length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Invoice</th>
                          <th>Total</th>
                          <th>Paid</th>
                          <th>Balance</th>
                          <th>Due</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fees.invoices.map((invoice) => (
                          <tr key={invoice.id}>
                            <td className="font-semibold text-slate-700">{invoice.title}</td>
                            <td>{formatCurrency(invoice.total)}</td>
                            <td className="text-violet-700">{formatCurrency(invoice.amountPaid)}</td>
                            <td className="font-semibold text-slate-800">
                              {formatCurrency(invoice.total - invoice.amountPaid)}
                            </td>
                            <td className="text-slate-500">{formatDate(invoice.dueDate)}</td>
                            <td>
                              <Badge tone={invoiceTones[invoice.status] || 'neutral'} dot>
                                {invoice.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    icon={Wallet}
                    title="No invoices for this term"
                    description="Create a class or student invoice from the fees page."
                    className="py-10"
                    action={
                      <Button onClick={() => navigate('/fees')}>
                        <Plus className="h-4 w-4" /> Create invoice
                      </Button>
                    }
                  />
                )}
              </div>
            </div>
          ) : null}
        </div>
      </Card>

      <StudentFormModal
        open={editOpen}
        student={student}
        classes={bootstrapQuery.data?.classes || []}
        onClose={() => setEditOpen(false)}
      />

      <ReportCardModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        studentId={student.id}
        termId={term?.id}
        studentName={`${student.firstName} ${student.lastName}`}
      />

      <ConfirmDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        onConfirm={archiveStudent}
        title="Archive this student?"
        description={`${student.firstName} ${student.lastName} will be marked as withdrawn. Historical results and fees are kept.`}
        confirmLabel="Archive student"
        danger
        loading={archiving}
      />
    </div>
  );
}
