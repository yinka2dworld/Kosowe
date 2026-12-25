import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  CalendarDays,
  Check,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  School,
  Star,
  Trash2,
  Users,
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
  Modal,
  PageHeader,
  ProgressBar,
  Select,
  Spinner,
  Tabs,
  Textarea,
} from '../components/ui.jsx';
import { cn, formatDate, formatNumber, fullName } from '../lib/utils.js';

const CLASS_LEVELS = [
  'Nursery 1',
  'Nursery 2',
  'Primary 1',
  'Primary 2',
  'Primary 3',
  'Primary 4',
  'Primary 5',
  'Primary 6',
  'JSS 1',
  'JSS 2',
  'JSS 3',
  'SS 1',
  'SS 2',
  'SS 3',
];

function defaultSession() {
  const now = new Date();
  const startYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    name: `${startYear}/${startYear + 1}`,
    startDate: `${startYear}-09-01`,
    endDate: `${startYear + 1}-07-31`,
  };
}

function SessionModal({ open, onClose }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(defaultSession);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (open) {
      setForm(defaultSession());
      setError('');
      setFieldErrors({});
    }
  }, [open]);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      await api.post('/academics/sessions', form);
      toast.success('Session created with three terms.');
      await queryClient.invalidateQueries({ queryKey: ['academics'] });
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
      title="New academic session"
      description="Kosowe automatically splits the session into First, Second and Third Term."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="session-form" loading={submitting}>
            Create session
          </Button>
        </>
      }
    >
      <form id="session-form" onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}
        <Field label="Session name" htmlFor="sessionName" required error={fieldErrors.name}>
          <Input
            id="sessionName"
            required
            value={form.name}
            onChange={update('name')}
            placeholder="Enter session name"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start date" htmlFor="sessionStart" required error={fieldErrors.startDate}>
            <Input
              id="sessionStart"
              type="date"
              required
              value={form.startDate}
              onChange={update('startDate')}
            />
          </Field>
          <Field label="End date" htmlFor="sessionEnd" required error={fieldErrors.endDate}>
            <Input
              id="sessionEnd"
              type="date"
              required
              value={form.endDate}
              onChange={update('endDate')}
            />
          </Field>
        </div>
        <div className="rounded-xl bg-brand-50 px-4 py-3 text-[12px] leading-5 text-brand-800">
          The first session you create becomes current automatically. You can switch the active term
          at any time.
        </div>
      </form>
    </Modal>
  );
}

const emptyClass = {
  name: '',
  level: '',
  arm: '',
  capacity: 40,
  order: 0,
  formTeacher: '',
  subjectIds: [],
};

function ClassModal({ open, onClose, klass, staff = [], subjects = [] }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyClass);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const editing = Boolean(klass?.id);

  useEffect(() => {
    if (!open) return;
    setForm(
      klass
        ? {
            name: klass.name || '',
            level: klass.level || '',
            arm: klass.arm || '',
            capacity: klass.capacity || 40,
            order: klass.order || 0,
            formTeacher: klass.formTeacher?.id || klass.formTeacher?._id || klass.formTeacher || '',
            subjectIds: (klass.subjects || []).map((subject) => subject.id || subject),
          }
        : { ...emptyClass }
    );
    setError('');
    setFieldErrors({});
  }, [open, klass]);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  function toggleSubject(id) {
    setForm((previous) => ({
      ...previous,
      subjectIds: previous.subjectIds.includes(id)
        ? previous.subjectIds.filter((entry) => entry !== id)
        : [...previous.subjectIds, id],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        name: form.name,
        level: form.level,
        arm: form.arm,
        capacity: Number(form.capacity) || 40,
        order: Number(form.order) || 0,
        formTeacher: form.formTeacher || '',
        subjectIds: form.subjectIds,
      };
      if (editing) {
        await api.patch(`/academics/classes/${klass.id}`, payload);
        toast.success('Class updated.');
      } else {
        await api.post('/academics/classes', payload);
        toast.success('Class created.');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['academics'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['staff'] }),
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
      title={editing ? 'Edit class' : 'Create a class'}
      description="Class arms (e.g. Primary 4A and 4B) should be separate classes."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="class-form" loading={submitting}>
            {editing ? 'Save changes' : 'Create class'}
          </Button>
        </>
      }
    >
      <form id="class-form" onSubmit={handleSubmit} className="space-y-5">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Class name" htmlFor="className" required error={fieldErrors.name}>
            <Input
              id="className"
              required
              value={form.name}
              onChange={update('name')}
              placeholder="Enter class name"
            />
          </Field>
          <Field label="Level" htmlFor="classLevel" error={fieldErrors.level}>
            <Select id="classLevel" value={form.level} onChange={update('level')}>
              <option value="">Select level</option>
              {CLASS_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Arm" htmlFor="classArm" hint="Optional class arm label.">
            <Input id="classArm" value={form.arm} onChange={update('arm')} placeholder="Enter class arm" />
          </Field>
          <Field label="Capacity" htmlFor="classCapacity" error={fieldErrors.capacity}>
            <Input
              id="classCapacity"
              type="number"
              min={1}
              max={500}
              value={form.capacity}
              onChange={update('capacity')}
            />
          </Field>
          <Field label="Form teacher" htmlFor="formTeacher" error={fieldErrors.formTeacher}>
            <Select id="formTeacher" value={form.formTeacher} onChange={update('formTeacher')}>
              <option value="">Not assigned</option>
              {staff
                .filter((member) => member.status === 'active')
                .map((member) => (
                  <option key={member.id} value={member.id}>
                    {fullName(member.user)}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Display order" htmlFor="classOrder" hint="Lower numbers appear first.">
            <Input
              id="classOrder"
              type="number"
              min={0}
              value={form.order}
              onChange={update('order')}
            />
          </Field>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-slate-700">Subjects offered</p>
          {subjects.length ? (
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 p-3">
              {subjects.map((subject) => {
                const selected = form.subjectIds.includes(subject.id);
                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => toggleSubject(subject.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition',
                      selected
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-brand-50'
                    )}
                  >
                    {selected ? <Check className="h-3 w-3" /> : null}
                    {subject.name}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-[12px] text-slate-500">
              Create subjects first, then assign them to this class.
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}

const emptySubject = { name: '', code: '', isActive: true };

function SubjectModal({ open, onClose, subject }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptySubject);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const editing = Boolean(subject?.id);

  useEffect(() => {
    if (!open) return;
    setForm(
      subject
        ? { name: subject.name || '', code: subject.code || '', isActive: subject.isActive !== false }
        : { ...emptySubject }
    );
    setError('');
    setFieldErrors({});
  }, [open, subject]);

  function update(field) {
    return (event) => {
      const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
      setForm((previous) => ({ ...previous, [field]: value }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = { name: form.name, code: form.code.toUpperCase(), isActive: form.isActive };
      if (editing) {
        await api.patch(`/academics/subjects/${subject.id}`, payload);
        toast.success('Subject updated.');
      } else {
        await api.post('/academics/subjects', payload);
        toast.success('Subject created.');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['academics'] }),
        queryClient.invalidateQueries({ queryKey: ['staff'] }),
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
      title={editing ? 'Edit subject' : 'Create a subject'}
      description="Subjects are used in class assignments, result sheets and report cards."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="subject-form" loading={submitting}>
            {editing ? 'Save changes' : 'Create subject'}
          </Button>
        </>
      }
    >
      <form id="subject-form" onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}
        <Field label="Subject name" htmlFor="subjectName" required error={fieldErrors.name}>
          <Input
            id="subjectName"
            required
            value={form.name}
            onChange={update('name')}
            placeholder="Enter subject name"
          />
        </Field>
        <Field label="Subject code" htmlFor="subjectCode" required error={fieldErrors.code}>
          <Input
            id="subjectCode"
            required
            value={form.code}
            onChange={update('code')}
            placeholder="Enter subject code"
            maxLength={12}
          />
        </Field>
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-4 py-3 text-[13px] font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={update('isActive')}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-200"
          />
          Active — available for result entry
        </label>
      </form>
    </Modal>
  );
}

export default function Academics() {
  const { user, refreshMe } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('calendar');
  const [sessionModal, setSessionModal] = useState(false);
  const [classModal, setClassModal] = useState({ open: false, klass: null });
  const [subjectModal, setSubjectModal] = useState({ open: false, subject: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState('');

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
  });

  const staffQuery = useQuery({
    queryKey: ['staff', 'all'],
    queryFn: () => api.get('/staff', { params: { limit: 100 } }).then((response) => response.data),
    enabled: isAdmin,
  });

  const data = bootstrapQuery.data;
  const sessions = data?.sessions || [];
  const terms = data?.terms || [];
  const classes = data?.classes || [];
  const subjects = data?.subjects || [];
  const staff = staffQuery.data?.items || [];

  const sessionName = useMemo(() => {
    const map = {};
    for (const session of sessions) map[session.id] = session.name;
    return map;
  }, [sessions]);

  const termsBySession = useMemo(() => {
    const map = {};
    for (const term of terms) {
      const key = term.session?.id || term.session;
      map[key] = map[key] || [];
      map[key].push(term);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    }
    return map;
  }, [terms]);

  const subjectUsage = useMemo(() => {
    const map = {};
    for (const klass of classes) {
      for (const subject of klass.subjects || []) {
        const id = subject.id || subject;
        map[id] = (map[id] || 0) + 1;
      }
    }
    return map;
  }, [classes]);

  async function setCurrentSession(sessionId) {
    setBusyId(sessionId);
    try {
      await api.post(`/academics/sessions/${sessionId}/set-current`);
      toast.success('Current session updated.');
      await queryClient.invalidateQueries({ queryKey: ['academics'] });
      refreshMe().catch(() => {});
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId('');
    }
  }

  async function setCurrentTerm(termId) {
    setBusyId(termId);
    try {
      await api.post(`/academics/terms/${termId}/set-current`);
      toast.success('Current term updated.');
      await queryClient.invalidateQueries({ queryKey: ['academics'] });
      refreshMe().catch(() => {});
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId('');
    }
  }

  async function toggleSubject(subject) {
    setBusyId(subject.id);
    try {
      await api.patch(`/academics/subjects/${subject.id}`, { isActive: !subject.isActive });
      await queryClient.invalidateQueries({ queryKey: ['academics'] });
      toast.success(subject.isActive ? 'Subject deactivated.' : 'Subject activated.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId('');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const endpoints = {
      session: `/academics/sessions/${deleteTarget.item.id}`,
      class: `/academics/classes/${deleteTarget.item.id}`,
      subject: `/academics/subjects/${deleteTarget.item.id}`,
    };
    try {
      await api.delete(endpoints[deleteTarget.type]);
      toast.success(
        deleteTarget.type === 'session'
          ? 'Session deleted.'
          : deleteTarget.type === 'class'
            ? 'Class deleted.'
            : 'Subject deleted.'
      );
      await queryClient.invalidateQueries({ queryKey: ['academics'] });
      await queryClient.invalidateQueries({ queryKey: ['overview'] });
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  }

  if (bootstrapQuery.isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-9 w-44 animate-pulse rounded-lg bg-slate-200/70" />
        <Card className="h-14 animate-pulse bg-slate-100/80" />
        <Card className="h-80 animate-pulse bg-slate-100/80" />
      </div>
    );
  }

  if (bootstrapQuery.isError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Academics" />
        <ErrorPanel message={getErrorMessage(bootstrapQuery.error)} onRetry={bootstrapQuery.refetch} />
      </div>
    );
  }

  const totalStudents = classes.reduce((sum, klass) => sum + (klass.studentCount || 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow="School setup"
        title="Academics"
        description="Sessions, terms, classes and subjects. Everything else in Kosowe builds on this foundation."
        actions={
          isAdmin ? (
            <>
              {tab === 'calendar' ? (
                <Button onClick={() => setSessionModal(true)}>
                  <Plus className="h-4 w-4" /> New session
                </Button>
              ) : null}
              {tab === 'classes' ? (
                <Button onClick={() => setClassModal({ open: true, klass: null })}>
                  <Plus className="h-4 w-4" /> New class
                </Button>
              ) : null}
              {tab === 'subjects' ? (
                <Button onClick={() => setSubjectModal({ open: true, subject: null })}>
                  <Plus className="h-4 w-4" /> New subject
                </Button>
              ) : null}
            </>
          ) : (
            <Badge tone="info">Read-only for teachers</Badge>
          )
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 card-shadow">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Classes</p>
            <School className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-1 text-xl font-display font-bold text-slate-900">{classes.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 card-shadow">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Subjects</p>
            <BookOpen className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-1 text-xl font-display font-bold text-slate-900">{subjects.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 card-shadow">
          <div className="flex items-center justify-between">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
              Enrolled students
            </p>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-1 text-xl font-display font-bold text-slate-900">{formatNumber(totalStudents)}</p>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="p-4 pb-0 sm:px-5">
          <Tabs
            tabs={[
              { value: 'calendar', label: 'Calendar' },
              { value: 'classes', label: `Classes (${classes.length})` },
              { value: 'subjects', label: `Subjects (${subjects.length})` },
            ]}
            value={tab}
            onChange={setTab}
            className="mb-4 w-fit"
          />
        </div>

        {tab === 'calendar' ? (
          <div className="space-y-5 p-4 sm:p-5">
            {sessions.length ? (
              sessions.map((session) => {
                const sessionTerms = termsBySession[session.id] || [];
                return (
                  <div key={session.id} className="overflow-hidden rounded-xl border border-slate-200">
                    <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-100 text-brand-700">
                          <CalendarDays className="h-4 w-4" />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-[13px] font-bold text-slate-800">{session.name}</p>
                            {session.isCurrent ? (
                              <Badge tone="success" dot>
                                Current
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-[10.5px] text-slate-500">
                            {formatDate(session.startDate)} — {formatDate(session.endDate)}
                          </p>
                        </div>
                      </div>
                      {isAdmin ? (
                        <div className="flex items-center gap-1.5">
                          {!session.isCurrent ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={busyId === session.id}
                              onClick={() => setCurrentSession(session.id)}
                            >
                              Make current
                            </Button>
                          ) : null}
                          {!session.isCurrent ? (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ type: 'session', item: session })}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              title="Delete session"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="divide-y divide-slate-100">
                      {sessionTerms.length ? (
                        sessionTerms.map((term) => (
                          <div
                            key={term.id}
                            className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={cn(
                                  'h-2 w-2 rounded-full',
                                  term.isCurrent ? 'bg-violet-500' : 'bg-slate-300'
                                )}
                              />
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="text-[12.5px] font-semibold text-slate-700">
                                    {term.name}
                                  </p>
                                  {term.isCurrent ? (
                                    <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-violet-700">
                                      Active
                                    </span>
                                  ) : null}
                                </div>
                                <p className="text-[10.5px] text-slate-400">
                                  {formatDate(term.startDate)} — {formatDate(term.endDate)}
                                </p>
                              </div>
                            </div>
                            {isAdmin && !term.isCurrent ? (
                              <button
                                type="button"
                                onClick={() => setCurrentTerm(term.id)}
                                disabled={Boolean(busyId)}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-brand-700 transition hover:text-brand-800 disabled:opacity-50"
                              >
                                <Star className="h-3 w-3" /> Set as current
                              </button>
                            ) : null}
                          </div>
                        ))
                      ) : (
                        <p className="px-4 py-4 text-[11px] text-slate-400">
                          No terms were created for this session.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="No academic session yet"
                description="Create your first session. Kosowe will split it into three terms automatically."
                action={
                  isAdmin ? (
                    <Button onClick={() => setSessionModal(true)}>
                      <Plus className="h-4 w-4" /> New session
                    </Button>
                  ) : null
                }
              />
            )}

            <p className="rounded-xl bg-sky-50 px-4 py-3 text-[11.5px] leading-5 text-sky-800">
              Attendance, results and fees are tied to the active term. Switch terms at the start of
              each term — historical records stay safe.
            </p>
          </div>
        ) : null}

        {tab === 'classes' ? (
          classes.length ? (
            <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-2 xl:grid-cols-3">
              {classes.map((klass) => (
                <div key={klass.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-xs font-display font-bold text-brand-700">
                        {klass.name.replace(/[^0-9A-Za-z]/g, '').slice(0, 3).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-[13px] font-bold text-slate-800">{klass.name}</p>
                        <p className="text-[10.5px] text-slate-500">
                          {klass.level || 'No level'}
                          {klass.arm ? ` · Arm ${klass.arm}` : ''}
                        </p>
                      </div>
                    </div>
                    {isAdmin ? (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setClassModal({ open: true, klass })}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                          title="Edit class"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ type: 'class', item: klass })}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          title="Delete class"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[10.5px] text-slate-500">
                      <span>
                        {klass.studentCount || 0} of {klass.capacity || 40} students
                      </span>
                      <span>
                        {Math.min(
                          100,
                          Math.round(((klass.studentCount || 0) / (klass.capacity || 40)) * 100)
                        )}
                        %
                      </span>
                    </div>
                    <ProgressBar
                      value={((klass.studentCount || 0) / (klass.capacity || 40)) * 100}
                      className="mt-1.5 h-1.5"
                      barClassName={
                        klass.studentCount >= (klass.capacity || 40)
                          ? 'bg-amber-500'
                          : 'bg-brand-600'
                      }
                    />
                  </div>

                  <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Form teacher</span>
                      <span className="font-semibold text-slate-700">
                        {klass.formTeacher?.user
                          ? fullName(klass.formTeacher.user)
                          : klass.formTeacher
                            ? 'Assigned'
                            : 'Not assigned'}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="shrink-0 text-slate-400">Subjects</span>
                      <div className="flex max-w-[70%] flex-wrap justify-end gap-1">
                        {(klass.subjects || []).slice(0, 4).map((subject) => (
                          <span
                            key={subject.id || subject}
                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-600"
                          >
                            {subject.name || subject.code || 'Subject'}
                          </span>
                        ))}
                        {klass.subjects?.length > 4 ? (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-500">
                            +{klass.subjects.length - 4}
                          </span>
                        ) : null}
                        {!klass.subjects?.length ? (
                          <span className="text-[10.5px] text-slate-400">None</span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setClassModal({ open: true, klass: null })}
                  className="flex min-h-[190px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 text-slate-400 transition hover:border-brand-300 hover:bg-brand-50/40 hover:text-brand-700"
                >
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-slate-100">
                    <Plus className="h-5 w-5" />
                  </span>
                  <span className="text-[12px] font-semibold">Add another class</span>
                </button>
              ) : null}
            </div>
          ) : (
            <EmptyState
              icon={School}
              title="No classes yet"
              description="Create classes so you can admit students, take attendance and record results."
              action={
                isAdmin ? (
                  <Button onClick={() => setClassModal({ open: true, klass: null })}>
                    <Plus className="h-4 w-4" /> Create first class
                  </Button>
                ) : null
              }
              className="py-14"
            />
          )
        ) : null}

        {tab === 'subjects' ? (
          subjects.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Code</th>
                    <th>Classes</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((subject) => (
                    <tr key={subject.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-50 text-violet-700">
                            <BookOpen className="h-4 w-4" />
                          </span>
                          <span className="text-[13px] font-semibold text-slate-800">
                            {subject.name}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="rounded bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">
                          {subject.code}
                        </span>
                      </td>
                      <td className="text-[12px] text-slate-500">
                        {subjectUsage[subject.id] || 0} class
                        {subjectUsage[subject.id] === 1 ? '' : 'es'}
                      </td>
                      <td>
                        <Badge tone={subject.isActive ? 'success' : 'neutral'} dot>
                          {subject.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {isAdmin ? (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleSubject(subject)}
                                disabled={busyId === subject.id}
                                className="rounded-lg px-2 py-1.5 text-[10.5px] font-bold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
                              >
                                {subject.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSubjectModal({ open: true, subject })}
                                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                title="Edit subject"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ type: 'subject', item: subject })}
                                className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                title="Delete subject"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="No subjects yet"
              description="Add the subjects your school offers. They will be available on result sheets."
              action={
                isAdmin ? (
                  <Button onClick={() => setSubjectModal({ open: true, subject: null })}>
                    <Plus className="h-4 w-4" /> Create first subject
                  </Button>
                ) : null
              }
              className="py-14"
            />
          )
        ) : null}
      </Card>

      <SessionModal open={sessionModal} onClose={() => setSessionModal(false)} />
      <ClassModal
        open={classModal.open}
        klass={classModal.klass}
        staff={staff}
        subjects={subjects}
        onClose={() => setClassModal({ open: false, klass: null })}
      />
      <SubjectModal
        open={subjectModal.open}
        subject={subjectModal.subject}
        onClose={() => setSubjectModal({ open: false, subject: null })}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={
          deleteTarget?.type === 'session'
            ? 'Delete academic session?'
            : deleteTarget?.type === 'class'
              ? 'Delete class?'
              : 'Delete subject?'
        }
        description={
          deleteTarget?.type === 'session'
            ? 'Sessions with academic records cannot be deleted. This action cannot be undone.'
            : deleteTarget?.type === 'class'
              ? 'Classes with students or historical records cannot be deleted. This action cannot be undone.'
              : 'Subjects in use cannot be deleted. Deactivate them instead.'
        }
        confirmLabel={`Delete ${deleteTarget?.type || 'record'}`}
        danger
        loading={deleting}
      />
    </div>
  );
}
