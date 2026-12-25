import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  Info,
  Save,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorPanel,
  Input,
  PageHeader,
  Select,
  Spinner,
} from '../components/ui.jsx';
import { cn, formatDate, formatDateInput, formatNumber, termLabel } from '../lib/utils.js';

const STATUSES = [
  {
    value: 'present',
    label: 'Present',
    icon: UserCheck,
    active: 'border-violet-600 bg-violet-600 text-white',
    inactive: 'border-violet-100 bg-violet-50/50 text-violet-700 hover:bg-violet-100',
    dot: 'bg-violet-500',
  },
  {
    value: 'absent',
    label: 'Absent',
    icon: UserX,
    active: 'border-rose-600 bg-rose-600 text-white',
    inactive: 'border-rose-100 bg-rose-50/50 text-rose-700 hover:bg-rose-100',
    dot: 'bg-rose-500',
  },
  {
    value: 'late',
    label: 'Late',
    icon: Clock3,
    active: 'border-amber-500 bg-amber-500 text-white',
    inactive: 'border-amber-100 bg-amber-50/50 text-amber-700 hover:bg-amber-100',
    dot: 'bg-amber-500',
  },
  {
    value: 'excused',
    label: 'Excused',
    icon: Info,
    active: 'border-sky-600 bg-sky-600 text-white',
    inactive: 'border-sky-100 bg-sky-50/50 text-sky-700 hover:bg-sky-100',
    dot: 'bg-sky-500',
  },
];

function AttendanceSkeleton() {
  return (
    <div className="space-y-4">
      <Card className="h-24 animate-pulse bg-slate-100/80" />
      {[1, 2, 3, 4, 5].map((key) => (
        <Card key={key} className="h-20 animate-pulse bg-slate-100/70" />
      ))}
    </div>
  );
}

export default function Attendance() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [selectedClass, setSelectedClass] = useState(searchParams.get('classId') || '');
  const [date, setDate] = useState(formatDateInput());
  const [entries, setEntries] = useState({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
    staleTime: 60_000,
  });

  const overviewQuery = useQuery({
    queryKey: ['overview'],
    queryFn: () => api.get('/school/overview').then((response) => response.data),
  });

  const classes = isAdmin ? bootstrapQuery.data?.classes || [] : overviewQuery.data?.classes || [];
  const current = isAdmin ? bootstrapQuery.data?.current : overviewQuery.data?.current;

  useEffect(() => {
    if (!classes.length) return;
    if (!selectedClass || !classes.some((klass) => klass.id === selectedClass)) {
      setSelectedClass(classes[0].id);
    }
  }, [classes, selectedClass]);

  const rosterQuery = useQuery({
    queryKey: ['attendance', selectedClass, date],
    queryFn: () =>
      api
        .get('/attendance', { params: { classId: selectedClass, date } })
        .then((response) => response.data),
    enabled: Boolean(selectedClass && date),
  });

  const roster = rosterQuery.data;

  useEffect(() => {
    if (!roster) {
      setEntries({});
      setDirty(false);
      return;
    }
    const next = {};
    for (const record of roster.records || []) {
      next[record.student.id] = {
        status: record.status || 'present',
        remark: record.remark || '',
      };
    }
    setEntries(next);
    setDirty(false);
  }, [roster]);

  const summary = useMemo(() => {
    const totals = { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
    for (const entry of Object.values(entries)) {
      if (totals[entry.status] !== undefined) totals[entry.status] += 1;
      totals.total += 1;
    }
    totals.rate = totals.total
      ? Math.round(((totals.present + totals.late) / totals.total) * 100)
      : 0;
    return totals;
  }, [entries]);

  function setStudentStatus(studentId, status) {
    setEntries((previous) => ({
      ...previous,
      [studentId]: { ...previous[studentId], status },
    }));
    setDirty(true);
  }

  function setStudentRemark(studentId, remark) {
    setEntries((previous) => ({
      ...previous,
      [studentId]: { ...previous[studentId], remark },
    }));
    setDirty(true);
  }

  function markAllPresent() {
    setEntries((previous) => {
      const next = {};
      for (const [studentId, entry] of Object.entries(previous)) {
        next[studentId] = { ...entry, status: 'present' };
      }
      return next;
    });
    setDirty(true);
  }

  async function saveAttendance() {
    if (!roster?.records?.length) return;
    setSaving(true);
    try {
      const records = roster.records.map((record) => ({
        studentId: record.student.id,
        status: entries[record.student.id]?.status || 'present',
        remark: entries[record.student.id]?.remark || '',
      }));
      const { data } = await api.post('/attendance', {
        classId: selectedClass,
        date,
        records,
      });
      toast.success(data.message || 'Attendance saved.');
      setDirty(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['attendance', selectedClass, date] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const className = classes.find((klass) => klass.id === selectedClass)?.name || 'class';

  return (
    <div>
      <PageHeader
        eyebrow="Daily register"
        title="Attendance"
        description="Mark the register from any device. Attendance feeds directly into report cards."
        actions={
          roster?.records?.length ? (
            <>
              <Button variant="secondary" onClick={markAllPresent}>
                <CheckCircle2 className="h-4 w-4" /> Mark all present
              </Button>
              <Button onClick={saveAttendance} loading={saving} disabled={!dirty && roster.marked}>
                <Save className="h-4 w-4" /> {roster.marked ? 'Update register' : 'Save register'}
              </Button>
            </>
          ) : null
        }
      />

      <Card className="mb-5 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="attendance-class" className="mb-1.5 block text-[12px] font-semibold text-slate-700">
              Class
            </label>
            <Select
              id="attendance-class"
              value={selectedClass}
              onChange={(event) => {
                setSelectedClass(event.target.value);
                setDirty(false);
              }}
              disabled={!classes.length}
            >
              {!classes.length ? <option value="">No classes available</option> : null}
              {classes.map((klass) => (
                <option key={klass.id} value={klass.id}>
                  {klass.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="attendance-date" className="mb-1.5 block text-[12px] font-semibold text-slate-700">
              Date
            </label>
            <Input
              id="attendance-date"
              type="date"
              value={date}
              max={formatDateInput()}
              onChange={(event) => {
                setDate(event.target.value);
                setDirty(false);
              }}
            />
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 sm:mb-px">
            <CalendarCheck2 className="h-4 w-4 text-brand-700" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Current term
              </p>
              <p className="text-[11.5px] font-semibold text-slate-700">{termLabel(current?.term)}</p>
            </div>
          </div>
        </div>
      </Card>

      {!classes.length && !bootstrapQuery.isLoading && !overviewQuery.isLoading ? (
        <Card>
          <EmptyState
            icon={Users}
            title={isAdmin ? 'No classes yet' : 'No classes assigned'}
            description={
              isAdmin
                ? 'Create a class and add students before taking attendance.'
                : 'Your school admin will assign classes to you. Check back later.'
            }
            className="py-14"
          />
        </Card>
      ) : rosterQuery.isLoading || bootstrapQuery.isLoading || overviewQuery.isLoading ? (
        <AttendanceSkeleton />
      ) : rosterQuery.isError ? (
        <ErrorPanel message={getErrorMessage(rosterQuery.error)} onRetry={rosterQuery.refetch} />
      ) : roster ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STATUSES.map((status) => {
              const Icon = status.icon;
              return (
                <Card key={status.value} className="flex items-center gap-3 p-4">
                  <span
                    className={cn(
                      'grid h-10 w-10 shrink-0 place-items-center rounded-xl',
                      status.value === 'present'
                        ? 'bg-violet-50 text-violet-700'
                        : status.value === 'absent'
                          ? 'bg-rose-50 text-rose-700'
                          : status.value === 'late'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-sky-50 text-sky-700'
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">{status.label}</p>
                    <p className="text-xl font-display font-bold leading-6 text-slate-900">
                      {formatNumber(summary[status.value])}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 device-row sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">{roster.class.name}</h2>
                <Badge tone={roster.marked ? 'success' : 'warning'} dot>
                  {roster.marked ? 'Register saved' : 'Not saved yet'}
                </Badge>
                {dirty ? <Badge tone="info">Unsaved changes</Badge> : null}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span>{formatDate(roster.date, { weekday: 'short' })}</span>
                <span className="h-3 w-px bg-slate-200" />
                <span>{formatNumber(summary.total)} students</span>
                <span className="h-3 w-px bg-slate-200" />
                <span className="font-semibold text-brand-700">{summary.rate}% present</span>
              </div>
            </div>

            {roster.records.length ? (
              <div className="divide-y divide-slate-100">
                {roster.records.map((record, index) => {
                  const entry = entries[record.student.id] || { status: 'present', remark: '' };
                  return (
                    <div
                      key={record.student.id}
                      className={cn(
                        'flex flex-col gap-3 px-4 py-3.5 transition sm:flex-row sm:items-center sm:justify-between sm:px-5',
                        entry.status === 'absent' ? 'bg-rose-50/25' : 'hover:bg-slate-50/50'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-5 text-[10px] font-bold text-slate-300">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <Avatar
                          firstName={record.student.firstName}
                          lastName={record.student.lastName}
                          src={record.student.photoUrl}
                          size="sm"
                        />
                        <div>
                          <p className="text-[13px] font-semibold text-slate-800">
                            {record.student.fullName}
                          </p>
                          <p className="text-[10px] text-slate-400">{record.student.admissionNo}</p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <Input
                          className="h-8 w-full text-[11px] sm:w-40"
                          placeholder="Remark (optional)"
                          value={entry.remark}
                          maxLength={240}
                          onChange={(event) => setStudentRemark(record.student.id, event.target.value)}
                        />
                        <div className="flex flex-wrap gap-1">
                          {STATUSES.map((status) => {
                            const Icon = status.icon;
                            const selected = entry.status === status.value;
                            return (
                              <button
                                key={status.value}
                                type="button"
                                onClick={() => setStudentStatus(record.student.id, status.value)}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[10.5px] font-semibold transition',
                                  selected ? status.active : status.inactive
                                )}
                                aria-pressed={selected}
                              >
                                <Icon className="h-3 w-3" />
                                {status.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={Users}
                title="No active students in this class"
                description="Admit students to this class before taking attendance."
                className="py-12"
              />
            )}

            {roster.records.length ? (
              <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-[11px] text-slate-500">
                  All students are pre-selected present. Adjust anyone who is absent, late or excused.
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" onClick={markAllPresent}>
                    Mark all present
                  </Button>
                  <Button
                    size="sm"
                    onClick={saveAttendance}
                    loading={saving}
                    disabled={!dirty && roster.marked}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving…' : 'Save register'}
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>
        </div>
      ) : null}

      {saving ? (
        <div className="pointer-events-none fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-[12px] font-semibold text-white shadow-lg">
          <Spinner className="h-4 w-4 text-white" /> Saving {className} attendance…
        </div>
      ) : null}
    </div>
  );
}
