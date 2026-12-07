import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  BookOpenCheck,
  Building2,
  Check,
  CreditCard,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import api, { getErrorMessage, getFieldErrors } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  Input,
  KeyValue,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '../components/ui.jsx';
import { cn, formatDate, fullName, termLabel } from '../lib/utils.js';

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

const DEFAULT_SCALE = [
  { grade: 'A1', min: 75, max: 100, remark: 'Excellent' },
  { grade: 'B2', min: 70, max: 74, remark: 'Very good' },
  { grade: 'B3', min: 65, max: 69, remark: 'Good' },
  { grade: 'C4', min: 60, max: 64, remark: 'Credit' },
  { grade: 'C5', min: 55, max: 59, remark: 'Credit' },
  { grade: 'C6', min: 50, max: 54, remark: 'Credit' },
  { grade: 'D7', min: 45, max: 49, remark: 'Pass' },
  { grade: 'E8', min: 40, max: 44, remark: 'Pass' },
  { grade: 'F9', min: 0, max: 39, remark: 'Fail' },
];

const schoolTypes = [
  { value: 'combined', label: 'Combined school' },
  { value: 'primary', label: 'Primary school' },
  { value: 'secondary', label: 'Secondary school' },
  { value: 'nursery', label: 'Nursery / early years' },
];

function SchoolProfileForm() {
  const { school, setSchool } = useAuth();
  const [form, setForm] = useState({
    name: '',
    type: 'combined',
    email: '',
    phone: '',
    address: '',
    motto: '',
    logoUrl: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    setForm({
      name: school?.name || '',
      type: school?.type || 'combined',
      email: school?.email || '',
      phone: school?.phone || '',
      address: school?.address || '',
      motto: school?.motto || '',
      logoUrl: school?.logoUrl || '',
    });
  }, [school]);

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFieldErrors({});
    try {
      const { data } = await api.patch('/school', form);
      if (data.school) setSchool(data.school);
      toast.success(data.message || 'School profile updated.');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
          {error}
        </div>
      ) : null}

      <div className="flex items-center gap-4">
        {form.logoUrl ? (
          <img
            src={form.logoUrl}
            alt="School logo preview"
            className="h-16 w-16 rounded-2xl border border-slate-200 object-cover"
          />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-100 text-brand-800">
            <GraduationCap className="h-7 w-7" />
          </span>
        )}
        <div>
          <p className="text-sm font-bold text-slate-800">School identity</p>
          <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
            Shown on report cards, invoices and school communication.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="School name" htmlFor="schoolName" className="sm:col-span-2" required error={fieldErrors.name}>
          <Input id="schoolName" required value={form.name} onChange={update('name')} />
        </Field>
        <Field label="School type" htmlFor="schoolType" error={fieldErrors.type}>
          <Select id="schoolType" value={form.type} onChange={update('type')}>
            {schoolTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="School email" htmlFor="schoolEmail" error={fieldErrors.email}>
          <Input id="schoolEmail" type="email" value={form.email} onChange={update('email')} />
        </Field>
        <Field label="Phone number" htmlFor="schoolPhone" error={fieldErrors.phone}>
          <Input id="schoolPhone" value={form.phone} onChange={update('phone')} />
        </Field>
        <Field label="Motto" htmlFor="schoolMotto" error={fieldErrors.motto}>
          <Input id="schoolMotto" value={form.motto} onChange={update('motto')} placeholder="Optional" />
        </Field>
        <Field label="Address" htmlFor="schoolAddress" className="sm:col-span-2" error={fieldErrors.address}>
          <Input id="schoolAddress" value={form.address} onChange={update('address')} />
        </Field>
        <Field
          label="Logo URL"
          htmlFor="schoolLogo"
          className="sm:col-span-2"
          hint="Paste a public HTTPS image URL."
          error={fieldErrors.logoUrl}
        >
          <Input id="schoolLogo" value={form.logoUrl} onChange={update('logoUrl')} placeholder="https://…" />
        </Field>
      </div>

      <div className="flex justify-end border-t border-slate-100 pt-5">
        <Button type="submit" loading={saving}>
          <Save className="h-4 w-4" /> Save school profile
        </Button>
      </div>
    </form>
  );
}

function AcademicSettingsForm() {
  const { school, setSchool } = useAuth();
  const [form, setForm] = useState({
    ca1Max: 20,
    ca2Max: 20,
    examMax: 60,
    gradingScale: DEFAULT_SCALE,
    attendanceDays: [1, 2, 3, 4, 5],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!school?.settings) return;
    setForm({
      ca1Max: school.settings.ca1Max ?? 20,
      ca2Max: school.settings.ca2Max ?? 20,
      examMax: school.settings.examMax ?? 60,
      gradingScale: (school.settings.gradingScale?.length
        ? school.settings.gradingScale
        : DEFAULT_SCALE
      ).map((row) => ({ ...row })),
      attendanceDays: school.settings.attendanceDays || [1, 2, 3, 4, 5],
    });
  }, [school]);

  const total = useMemo(
    () => Number(form.ca1Max) + Number(form.ca2Max) + Number(form.examMax),
    [form.ca1Max, form.ca2Max, form.examMax]
  );

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  function updateGrade(index, field, value) {
    setForm((previous) => ({
      ...previous,
      gradingScale: previous.gradingScale.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row
      ),
    }));
  }

  function addGrade() {
    setForm((previous) => ({
      ...previous,
      gradingScale: [
        ...previous.gradingScale,
        { grade: '', min: 0, max: 0, remark: '' },
      ],
    }));
  }

  function removeGrade(index) {
    setForm((previous) => ({
      ...previous,
      gradingScale: previous.gradingScale.filter((_, rowIndex) => rowIndex !== index),
    }));
  }

  function toggleDay(day) {
    setForm((previous) => ({
      ...previous,
      attendanceDays: previous.attendanceDays.includes(day)
        ? previous.attendanceDays.filter((entry) => entry !== day)
        : [...previous.attendanceDays, day].sort((a, b) => a - b),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    if (total !== 100) {
      setError('CA1, CA2 and Exam maximums must add up to 100.');
      return;
    }
    if (!form.gradingScale.length) {
      setError('Add at least one grading row.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        settings: {
          ca1Max: Number(form.ca1Max),
          ca2Max: Number(form.ca2Max),
          examMax: Number(form.examMax),
          attendanceDays: form.attendanceDays,
          gradingScale: form.gradingScale.map((row) => ({
            grade: String(row.grade).trim().toUpperCase(),
            min: Number(row.min),
            max: Number(row.max),
            remark: row.remark || '',
          })),
        },
      };
      const { data } = await api.patch('/school', payload);
      if (data.school) setSchool(data.school);
      toast.success('Academic settings updated.');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
          {error}
        </div>
      ) : null}

      <section>
        <h3 className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
          Assessment structure
        </h3>
        <p className="mb-3 text-[11.5px] leading-5 text-slate-500">
          These maximums are used on result sheets. They must add up to 100.
        </p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="CA1 maximum" htmlFor="ca1Max">
            <Input
              id="ca1Max"
              type="number"
              min={0}
              max={100}
              value={form.ca1Max}
              onChange={update('ca1Max')}
            />
          </Field>
          <Field label="CA2 maximum" htmlFor="ca2Max">
            <Input
              id="ca2Max"
              type="number"
              min={0}
              max={100}
              value={form.ca2Max}
              onChange={update('ca2Max')}
            />
          </Field>
          <Field label="Exam maximum" htmlFor="examMax">
            <Input
              id="examMax"
              type="number"
              min={0}
              max={100}
              value={form.examMax}
              onChange={update('examMax')}
            />
          </Field>
        </div>
        <div
          className={cn(
            'mt-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold',
            total === 100 ? 'bg-violet-50 text-violet-700' : 'bg-rose-50 text-rose-700'
          )}
        >
          {total === 100 ? <Check className="h-3.5 w-3.5" /> : null}
          Total: {total} / 100
        </div>
      </section>

      <section className="border-t border-slate-100 pt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
              Grading scale
            </h3>
            <p className="mt-1 text-[11.5px] text-slate-500">
              WAEC-style by default. Grades apply to result totals and report cards.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setForm((previous) => ({ ...previous, gradingScale: DEFAULT_SCALE.map((row) => ({ ...row })) }))}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset default
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={addGrade}>
              <Plus className="h-3.5 w-3.5" /> Add row
            </Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="w-24">Grade</th>
                  <th className="w-24">Min %</th>
                  <th className="w-24">Max %</th>
                  <th>Remark</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {form.gradingScale.map((row, index) => (
                  <tr key={index}>
                    <td>
                      <Input
                        className="h-8 w-16 text-center text-[12px] font-bold uppercase"
                        value={row.grade}
                        maxLength={5}
                        onChange={(event) => updateGrade(index, 'grade', event.target.value)}
                      />
                    </td>
                    <td>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        className="h-8 w-16 text-center text-[12px]"
                        value={row.min}
                        onChange={(event) => updateGrade(index, 'min', event.target.value)}
                      />
                    </td>
                    <td>
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        className="h-8 w-16 text-center text-[12px]"
                        value={row.max}
                        onChange={(event) => updateGrade(index, 'max', event.target.value)}
                      />
                    </td>
                    <td>
                      <Input
                        className="h-8 text-[12px]"
                        value={row.remark || ''}
                        onChange={(event) => updateGrade(index, 'remark', event.target.value)}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => removeGrade(index)}
                        disabled={form.gradingScale.length === 1}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        title="Remove grade"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="border-t border-slate-100 pt-5">
        <h3 className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
          School week
        </h3>
        <p className="mb-3 text-[11.5px] text-slate-500">
          Days your school typically holds classes. This guides attendance expectations.
        </p>
        <div className="flex flex-wrap gap-2">
          {DAYS.map((day) => {
            const selected = form.attendanceDays.includes(day.value);
            return (
              <button
                key={day.value}
                type="button"
                onClick={() => toggleDay(day.value)}
                className={cn(
                  'rounded-lg border px-3.5 py-2 text-[12px] font-semibold transition',
                  selected
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-brand-200 hover:bg-brand-50'
                )}
              >
                {day.label}
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex justify-end border-t border-slate-100 pt-5">
        <Button type="submit" loading={saving} disabled={total !== 100}>
          <Save className="h-4 w-4" /> Save academic settings
        </Button>
      </div>
    </form>
  );
}

function SecurityForm() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    if (form.newPassword !== form.confirm) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.patch('/auth/password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      toast.success(data.message || 'Password updated. Please sign in again.');
      await logout();
      navigate('/login?expired=1', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setFieldErrors(getFieldErrors(requestError));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700">
          {error}
        </div>
      ) : null}
      <div className="flex items-start gap-3 rounded-xl bg-sky-50 px-4 py-3 text-[11.5px] leading-5 text-sky-800">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        Changing your password signs you out everywhere. Use a strong, unique password you do not
        reuse on other sites.
      </div>
      <Field label="Current password" htmlFor="currentPassword" required error={fieldErrors.currentPassword}>
        <Input
          id="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          value={form.currentPassword}
          onChange={update('currentPassword')}
        />
      </Field>
      <Field
        label="New password"
        htmlFor="newPassword"
        required
        hint="At least 8 characters."
        error={fieldErrors.newPassword}
      >
        <Input
          id="newPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={form.newPassword}
          onChange={update('newPassword')}
        />
      </Field>
      <Field label="Confirm new password" htmlFor="confirmPassword" required>
        <Input
          id="confirmPassword"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          value={form.confirm}
          onChange={update('confirm')}
        />
      </Field>
      <Button type="submit" loading={saving}>
        <KeyRound className="h-4 w-4" /> Update password
      </Button>
    </form>
  );
}

function AccountDetails() {
  const { user, school, staff } = useAuth();
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div>
        <div className="flex items-center gap-3.5">
          <Avatar
            firstName={user?.firstName}
            lastName={user?.lastName}
            src={user?.avatarUrl}
            size="lg"
          />
          <div>
            <p className="text-base font-bold text-slate-900">{fullName(user)}</p>
            <p className="text-[12px] capitalize text-slate-500">{user?.role}</p>
          </div>
        </div>
        <div className="mt-5 grid gap-0.5">
          <KeyValue label="Email address" value={user?.email} />
          <KeyValue label="Phone number" value={user?.phone} />
          <KeyValue label="Account status" value={user?.status} />
          {staff ? <KeyValue label="Staff number" value={staff.staffNo} /> : null}
          {staff?.designation ? <KeyValue label="Designation" value={staff.designation} /> : null}
          <KeyValue label="Last sign in" value={user?.lastLoginAt ? formatDate(user.lastLoginAt) : '—'} />
        </div>
      </div>
      <div className="rounded-xl bg-slate-50 p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">School</p>
        <p className="mt-1 text-sm font-bold text-slate-900">{school?.name}</p>
        <p className="mt-0.5 text-[11.5px] text-slate-500 capitalize">
          {school?.type} school · {school?.subscription?.label}
        </p>
        <div className="mt-3 grid gap-0.5">
          <KeyValue
            label="Subscription"
            value={
              school?.subscription?.status === 'trialing'
                ? `Trial · ${school.subscription.trialDaysLeft} days left`
                : school?.subscription?.label
            }
          />
          <KeyValue
            label="Current period ends"
            value={
              school?.subscription?.status === 'trialing'
                ? formatDate(school?.subscription?.trialEndsAt)
                : formatDate(school?.subscription?.currentPeriodEnd)
            }
          />
          <KeyValue label="Timezone" value={school?.settings?.timezone} />
        </div>
        {user?.role === 'admin' ? (
          <Link
            to="/billing"
            className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-700 hover:text-brand-800"
          >
            Manage subscription <CreditCard className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export default function Settings() {
  const { user, school, isAdmin, refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState(isAdmin ? 'school' : 'account');

  const tabs = [
    ...(isAdmin ? [{ value: 'school', label: 'School profile' }] : []),
    ...(isAdmin ? [{ value: 'academic', label: 'Academic settings' }] : []),
    { value: 'security', label: 'Password & security' },
    { value: 'account', label: 'Account details' },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={isAdmin ? 'Administration' : 'Your account'}
        title="Settings"
        description={
          isAdmin
            ? 'Keep your school identity, grading system and account security up to date.'
            : 'Manage your Kosowe account and password. School-wide settings are handled by your administrator.'
        }
        actions={
          isAdmin ? (
            <Badge tone="info" dot>
              {termLabel(null).replace('No active term', 'School admin')}
            </Badge>
          ) : null
        }
      />

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-4 sm:px-5">
          <Tabs tabs={tabs} value={tab} onChange={setTab} className="w-fit" />
        </div>
        <div className="p-5 sm:p-6">
          {tab === 'school' && isAdmin ? <SchoolProfileForm /> : null}
          {tab === 'academic' && isAdmin ? <AcademicSettingsForm /> : null}
          {tab === 'security' ? <SecurityForm /> : null}
          {tab === 'account' ? <AccountDetails /> : null}
        </div>
      </Card>

      {!isAdmin ? (
        <p className="mt-4 text-[11px] leading-5 text-slate-500">
          Signed in as a teacher at {school?.name}. Contact your school administrator for profile or
          academic policy changes.
        </p>
      ) : null}
    </div>
  );
}
