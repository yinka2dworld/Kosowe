import { useDeferredValue, useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Archive, Pencil, Plus, UserCog } from 'lucide-react';
import api, { getErrorMessage, getFieldErrors } from '../lib/api.js';
import {
  Avatar,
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
  Pagination,
  SearchInput,
  Select,
  Textarea,
} from '../components/ui.jsx';
import { cn, formatDate, formatDateInput } from '../lib/utils.js';

const emptyStaff = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  staffNo: '',
  role: 'teacher',
  designation: 'Teacher',
  department: '',
  qualification: '',
  gender: '',
  dateJoined: formatDateInput(),
  address: '',
  classIds: [],
  subjectIds: [],
};

function staffToForm(staff) {
  if (!staff) return { ...emptyStaff, dateJoined: formatDateInput() };
  return {
    firstName: staff.user?.firstName || '',
    lastName: staff.user?.lastName || '',
    email: staff.user?.email || '',
    phone: staff.user?.phone || '',
    password: '',
    staffNo: staff.staffNo || '',
    role: staff.user?.role === 'adminStaff' ? 'adminStaff' : 'teacher',
    designation: staff.designation || 'Teacher',
    department: staff.department || '',
    qualification: staff.qualification || '',
    gender: staff.gender || '',
    dateJoined: staff.dateJoined ? formatDateInput(staff.dateJoined) : '',
    address: staff.address || '',
    classIds: (staff.classes || []).map((klass) => klass.id || klass),
    subjectIds: (staff.subjects || []).map((subject) => subject.id || subject),
  };
}

function StaffFormModal({ open, onClose, staff, classes, subjects }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyStaff);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const editing = Boolean(staff?.id);

  useEffect(() => {
    if (open) {
      setForm(staffToForm(staff));
      setError('');
      setFieldErrors({});
    }
  }, [open, staff]);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  function toggle(listField, id) {
    setForm((previous) => {
      const current = previous[listField];
      return {
        ...previous,
        [listField]: current.includes(id)
          ? current.filter((entry) => entry !== id)
          : [...current, id],
      };
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});

    const payload = {
      firstName: form.firstName,
      lastName: form.lastName,
      email: form.email.trim(),
      phone: form.phone,
      staffNo: form.staffNo.trim() || undefined,
      role: form.role,
      designation: form.designation,
      department: form.department,
      qualification: form.qualification,
      gender: form.gender || undefined,
      dateJoined: form.dateJoined || undefined,
      address: form.address,
      classIds: form.role === 'teacher' ? form.classIds : [],
      subjectIds: form.role === 'teacher' ? form.subjectIds : [],
    };
    if (form.password) payload.password = form.password;

    try {
      if (editing) {
        await api.patch(`/staff/${staff.id}`, payload);
        toast.success('Staff record updated.');
      } else {
        await api.post('/staff', payload);
        toast.success('Staff account created. Share the login details securely.');
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['staff'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
        queryClient.invalidateQueries({ queryKey: ['academics'] }),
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
      title={editing ? 'Edit staff member' : 'Add a staff member'}
      description={
        editing
          ? 'Update staff details and teaching assignments.'
          : 'Creates a staff account they can use on desktop and mobile.'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="staff-form" loading={submitting}>
            {editing ? 'Save changes' : 'Create staff account'}
          </Button>
        </>
      }
    >
      <form id="staff-form" onSubmit={handleSubmit} className="space-y-6">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
            {error}
          </div>
        ) : null}

        <section>
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Personal details
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="staffFirstName" required error={fieldErrors.firstName}>
              <Input
                id="staffFirstName"
                required
                value={form.firstName}
                onChange={update('firstName')}
              />
            </Field>
            <Field label="Last name" htmlFor="staffLastName" required error={fieldErrors.lastName}>
              <Input
                id="staffLastName"
                required
                value={form.lastName}
                onChange={update('lastName')}
              />
            </Field>
            <Field label="Email address" htmlFor="staffEmail" required error={fieldErrors.email}>
              <Input
                id="staffEmail"
                type="email"
                required
                value={form.email}
                onChange={update('email')}
              />
            </Field>
            <Field label="Phone number" htmlFor="staffPhone" error={fieldErrors.phone}>
              <Input id="staffPhone" value={form.phone} onChange={update('phone')} />
            </Field>
            <Field label="Gender" htmlFor="staffGender">
              <Select id="staffGender" value={form.gender} onChange={update('gender')}>
                <option value="">Not specified</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </Select>
            </Field>
            <Field label="Date joined" htmlFor="staffDateJoined">
              <Input
                id="staffDateJoined"
                type="date"
                value={form.dateJoined}
                onChange={update('dateJoined')}
              />
            </Field>
          </div>
        </section>

        <section className="border-t border-slate-100 pt-5">
          <h3 className="mb-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Role & account
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Account role" htmlFor="staffRole">
              <Select
                id="staffRole"
                value={form.role}
                onChange={(event) =>
                  setForm((previous) => ({
                    ...previous,
                    role: event.target.value,
                    designation: event.target.value === 'teacher' ? 'Teacher' : 'Administrative staff',
                  }))
                }
              >
                <option value="teacher">Teacher</option>
                <option value="adminStaff">Administrative staff</option>
              </Select>
            </Field>
            <Field label="Designation" htmlFor="designation">
              <Input id="designation" value={form.designation} onChange={update('designation')} />
            </Field>
            <Field label="Department" htmlFor="department">
              <Input id="department" value={form.department} onChange={update('department')} />
            </Field>
            <Field label="Staff number" htmlFor="staffNo" hint="Leave blank to generate automatically.">
              <Input id="staffNo" value={form.staffNo} onChange={update('staffNo')} />
            </Field>
            <Field label="Highest qualification" htmlFor="qualification">
              <Input
                id="qualification"
                value={form.qualification}
                onChange={update('qualification')}
                placeholder="Enter highest qualification"
              />
            </Field>
            <Field
              label={editing ? 'Reset password' : 'Temporary password'}
              htmlFor="staffPassword"
              required={!editing}
              error={fieldErrors.password}
              hint={editing ? 'Leave blank to keep the current password.' : 'At least 8 characters.'}
              className="sm:col-span-2"
            >
              <Input
                id="staffPassword"
                type="password"
                required={!editing}
                minLength={editing ? undefined : 8}
                value={form.password}
                onChange={update('password')}
                placeholder={editing ? 'Leave blank to keep current password' : 'Create a secure temporary password'}
              />
            </Field>
            <Field label="Address" htmlFor="staffAddress" className="sm:col-span-2">
              <Textarea
                id="staffAddress"
                rows={2}
                value={form.address}
                onChange={update('address')}
              />
            </Field>
          </div>
        </section>

        {form.role === 'teacher' ? (
        <section className="border-t border-slate-100 pt-5">
          <h3 className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Teaching assignments
          </h3>
          <p className="mb-3 text-[11px] text-slate-500">
            Assigned teachers can mark attendance and enter results for these classes and subjects.
          </p>
          <div className="rounded-xl border border-slate-200 p-3.5">
            <p className="mb-2 text-[11px] font-bold text-slate-700">Classes</p>
            {classes.length ? (
              <div className="flex flex-wrap gap-1.5">
                {classes.map((klass) => {
                  const selected = form.classIds.includes(klass.id);
                  return (
                    <button
                      key={klass.id}
                      type="button"
                      onClick={() => toggle('classIds', klass.id)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition',
                        selected
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-brand-50'
                      )}
                    >
                      {klass.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">No classes created yet.</p>
            )}
          </div>
          <div className="mt-3 rounded-xl border border-slate-200 p-3.5">
            <p className="mb-2 text-[11px] font-bold text-slate-700">Subjects</p>
            {subjects.length ? (
              <div className="flex flex-wrap gap-1.5">
                {subjects.map((subject) => {
                  const selected = form.subjectIds.includes(subject.id);
                  return (
                    <button
                      key={subject.id}
                      type="button"
                      onClick={() => toggle('subjectIds', subject.id)}
                      className={cn(
                        'rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition',
                        selected
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-brand-50'
                      )}
                    >
                      {subject.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-[11px] text-slate-400">No subjects created yet.</p>
            )}
          </div>
        </section>
        ) : null}
      </form>
    </Modal>
  );
}

export default function Staff() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState({ open: false, staff: null });
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch]);

  const bootstrapQuery = useQuery({
    queryKey: ['academics'],
    queryFn: () => api.get('/academics/bootstrap').then((response) => response.data),
    staleTime: 60_000,
  });

  const staffQuery = useQuery({
    queryKey: ['staff', { page, search: deferredSearch }],
    queryFn: () =>
      api
        .get('/staff', { params: { page, limit: 20, search: deferredSearch || undefined } })
        .then((response) => response.data),
  });

  async function archiveStaff() {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await api.delete(`/staff/${archiveTarget.id}`);
      toast.success('Staff member archived.');
      setArchiveTarget(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['staff'] }),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setArchiving(false);
    }
  }

  const data = staffQuery.data;
  const staffList = data?.items || [];

  return (
    <div>
      <PageHeader
        eyebrow="People"
        title="Staff"
        description="Create and manage teacher and administrative staff accounts."
        actions={
          <Button onClick={() => setModal({ open: true, staff: null })}>
            <Plus className="h-4 w-4" /> Add staff
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput
            className="w-full sm:max-w-xs"
            placeholder="Search name, email or staff number"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-500">
              {data?.pagination?.total || 0} staff member{data?.pagination?.total === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {staffQuery.isError ? (
          <div className="p-4">
            <ErrorPanel message={getErrorMessage(staffQuery.error)} onRetry={staffQuery.refetch} />
          </div>
        ) : staffQuery.isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((key) => (
              <div key={key} className="flex animate-pulse items-center gap-4">
                <div className="h-10 w-10 rounded-full bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-40 rounded bg-slate-100" />
                  <div className="h-2.5 w-24 rounded bg-slate-50" />
                </div>
              </div>
            ))}
          </div>
        ) : staffList.length ? (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Staff member</th>
                    <th>Designation</th>
                    <th>Assignments</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {staffList.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar
                            firstName={member.user?.firstName}
                            lastName={member.user?.lastName}
                            src={member.user?.avatarUrl}
                            size="sm"
                          />
                          <div>
                            <p className="whitespace-nowrap text-[13px] font-semibold text-slate-800">
                              {member.user?.firstName} {member.user?.lastName}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-slate-400">
                              {member.staffNo} · {member.user?.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <p className="text-[12.5px] font-medium text-slate-700">
                          {member.designation || 'Teacher'}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-slate-400">
                          {member.department || 'No department'}
                        </p>
                      </td>
                      <td>
                        <div className="flex max-w-[250px] flex-wrap gap-1">
                          {member.classes?.slice(0, 2).map((klass) => (
                            <span
                              key={klass.id || klass}
                              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                            >
                              {klass.name || 'Class'}
                            </span>
                          ))}
                          {member.classes?.length > 2 ? (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                              +{member.classes.length - 2}
                            </span>
                          ) : null}
                          {!member.classes?.length ? (
                            <span className="text-[11px] text-slate-400">No classes</span>
                          ) : null}
                        </div>
                        <p className="mt-1 text-[10.5px] text-slate-400">
                          {member.subjects?.length || 0} subject
                          {member.subjects?.length === 1 ? '' : 's'}
                        </p>
                      </td>
                      <td>
                        <span className="text-[12px] text-slate-500">
                          {formatDate(member.dateJoined)}
                        </span>
                      </td>
                      <td>
                        <Badge
                          tone={member.status === 'active' ? 'success' : 'neutral'}
                          dot
                        >
                          {member.status}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setModal({ open: true, staff: member })}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                            title="Edit staff"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {member.status === 'active' ? (
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(member)}
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              title="Archive staff"
                            >
                              <Archive className="h-4 w-4" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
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
            icon={UserCog}
            title={search ? 'No staff match your search' : 'No staff yet'}
            description={
              search
                ? 'Try a different name, email or staff number.'
                : 'Add teachers and staff to assign classes and subjects.'
            }
            action={
              <Button onClick={() => setModal({ open: true, staff: null })}>
                <Plus className="h-4 w-4" /> Add staff
              </Button>
            }
          />
        )}
      </Card>

      <StaffFormModal
        open={modal.open}
        staff={modal.staff}
        classes={bootstrapQuery.data?.classes || []}
        subjects={bootstrapQuery.data?.subjects || []}
        onClose={() => setModal({ open: false, staff: null })}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={archiveStaff}
        title="Archive staff member?"
        description={`${archiveTarget?.user?.firstName || 'This staff member'} will lose access immediately. Historical records are kept.`}
        confirmLabel="Archive staff"
        danger
        loading={archiving}
      />
    </div>
  );
}
