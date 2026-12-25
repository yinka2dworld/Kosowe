import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Megaphone,
  Plus,
  Receipt,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api, { getErrorMessage } from '../lib/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorPanel,
  PageHeader,
  ProgressBar,
  StatCard,
  Avatar,
} from '../components/ui.jsx';
import {
  cn,
  formatCurrency,
  formatDate,
  formatDateShort,
  formatNumber,
  termLabel,
} from '../lib/utils.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function ChartTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg">
      <p className="text-[11px] font-semibold text-slate-500">{label}</p>
      <p className="mt-0.5 font-display text-base font-bold text-brand-950">
        {formatNumber(payload[0].value)}
        {suffix}
      </p>
    </div>
  );
}

function AttendanceTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-lg">
      <p className="text-[11px] font-semibold text-slate-500">
        {formatDate(row.date, { weekday: 'short', day: 'numeric', month: 'short' })}
      </p>
      <p className="mt-0.5 font-display text-base font-bold text-brand-950">
        {row.marked ? `${row.rate}% present` : 'Not marked'}
      </p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-16 w-64 animate-pulse rounded-xl bg-slate-200/70" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <Card key={key} className="h-28 animate-pulse bg-slate-100/80" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="h-80 animate-pulse bg-slate-100/80 xl:col-span-2" />
        <Card className="h-80 animate-pulse bg-slate-100/80" />
      </div>
    </div>
  );
}

function AnnouncementsCard({ announcements, compact = false }) {
  return (
    <Card className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div>
          <h3 className="font-display text-base font-bold text-brand-950">Announcements</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">Latest news from your school</p>
        </div>
        <Link
          to="/announcements"
          className="flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:text-brand-800"
        >
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="flex-1 divide-y divide-slate-100">
        {announcements?.length ? (
          announcements.slice(0, compact ? 3 : 4).map((item) => (
            <div key={item.id} className="flex gap-3 px-5 py-3.5">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
                {item.pinned ? (
                  <Megaphone className="h-4 w-4" />
                ) : (
                  <CalendarCheck2 className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {item.pinned ? (
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wider text-amber-700">
                      Pinned
                    </span>
                  ) : null}
                  <p className="truncate text-[12.5px] font-semibold text-slate-800">{item.title}</p>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[11px] leading-4 text-slate-500">
                  {item.body}
                </p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {formatDateShort(item.publishedAt)}
                  {item.class?.name ? ` · ${item.class.name}` : ''}
                </p>
              </div>
            </div>
          ))
        ) : (
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Publish school news to keep your staff informed."
            className="py-8"
          />
        )}
      </div>
    </Card>
  );
}

function SetupChecklist({ data }) {
  const navigate = useNavigate();
  const steps = [
    {
      label: 'Set up academic session & term',
      description: 'Your calendar powers attendance, results and fees.',
      done: Boolean(data?.current?.term),
      to: '/academics',
    },
    {
      label: 'Create your classes',
      description: 'Add class levels, arms and form teachers.',
      done: (data?.counts?.classes || 0) > 0,
      to: '/academics',
    },
    {
      label: 'Admit your first students',
      description: 'Add students and their guardian contacts.',
      done: (data?.counts?.students || 0) > 0,
      to: '/students',
    },
    {
      label: 'Add your staff',
      description: 'Give teachers accounts and class assignments.',
      done: (data?.counts?.staff || 0) > 0,
      to: '/staff',
    },
  ];
  const remaining = steps.filter((step) => !step.done).length;
  if (!remaining) return null;

  return (
    <Card className="overflow-hidden">
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1.1fr_1.5fr] lg:items-center">
        <div>
          <Badge tone="warning" dot>
            {remaining} step{remaining === 1 ? '' : 's'} to go
          </Badge>
          <h2 className="mt-3 font-display text-xl font-bold tracking-tight text-brand-950">
            Finish setting up your school
          </h2>
          <p className="mt-1 max-w-sm text-[13px] leading-6 text-slate-500">
            A few quick steps and your team can start marking attendance, recording results and
            collecting fees.
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {steps.map((step, index) => (
            <button
              key={step.label}
              type="button"
              onClick={() => navigate(step.to)}
              className={cn(
                'flex items-start gap-3 rounded-xl border p-3 text-left transition',
                step.done
                  ? 'border-brand-200 bg-brand-50/60'
                  : 'border-slate-200 bg-white hover:border-brand-200 hover:bg-brand-50/30'
              )}
            >
              {step.done ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
              ) : (
                <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand-100 text-[9px] font-bold text-brand-700">
                  {index + 1}
                </span>
              )}
              <span>
                <span
                  className={cn(
                    'block text-[12px] font-semibold',
                    step.done ? 'text-brand-800' : 'text-slate-800'
                  )}
                >
                  {step.label}
                </span>
                <span className="mt-0.5 block text-[10.5px] leading-4 text-slate-500">
                  {step.description}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}

function TrialBanner({ school }) {
  const { trialDays, trialTerms, trialSessions } = useAuth();
  const sub = school?.subscription;
  if (!sub || sub.status !== 'trialing' || !sub.hasAccess) return null;
  const totalDays = sub.trialDurationDays || trialDays;
  const totalTerms = sub.trialTerms || trialTerms;
  const totalSessions = sub.trialSessions || trialSessions;

  return (
    <div className="chalk-panel relative overflow-hidden rounded-2xl p-5 text-white shadow-sm sm:p-6">
      <div className="pointer-events-none absolute inset-0 auth-pattern opacity-40" />
      <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-brand-500/30 blur-3xl" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-amber-300">
              Free trial · {totalSessions} session{totalSessions === 1 ? '' : 's'} ({totalTerms} terms)
            </span>
            <span className="text-[11px] text-white/50">Full access — no card required</span>
          </div>
          <h2 className="mt-2.5 font-display text-xl font-bold tracking-tight sm:text-2xl">
            {sub.trialDaysLeft} day{sub.trialDaysLeft === 1 ? '' : 's'} left in your free trial
          </h2>
          <p className="mt-1 text-[12.5px] text-brand-100/70">
            Your {totalSessions}-session ({totalTerms}-term) trial runs until{' '}
            {formatDate(sub.trialEndsAt)}. Choose a plan before then to keep everything running
            without interruption.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <ProgressBar
              value={Math.min(100, (sub.trialDaysLeft / totalDays) * 100)}
              className="h-1.5 w-40 bg-white/10 sm:w-56"
              barClassName="bg-amber-400"
            />
            <span className="text-[10px] font-semibold text-white/45">
              {totalDays - sub.trialDaysLeft} of {totalDays} days used
            </span>
          </div>
        </div>
        <Link
          to="/billing"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12px] font-bold text-brand-900 transition hover:bg-brand-50"
        >
          Choose a plan <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

function AdminDashboard({ data }) {
  const { user, school } = useAuth();
  const navigate = useNavigate();

  const markedDays = data.attendanceTrend?.filter((day) => day.marked) || [];
  const averageAttendance = markedDays.length
    ? Math.round(markedDays.reduce((sum, day) => sum + day.rate, 0) / markedDays.length)
    : 0;
  const pendingInvoices = (data.feeStatus || []).find((row) => row.status === 'unpaid');

  const pieData = useMemo(
    () => [
      { name: 'Collected', value: data.fees?.collected || 0, color: 'var(--color-brand-600)' },
      { name: 'Outstanding', value: data.fees?.outstanding || 0, color: 'var(--color-slate-200)' },
    ],
    [data.fees]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${termLabel(data.current?.term)} · ${new Date().toLocaleDateString('en-NG', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        })}`}
        title={`${greeting()}, ${user?.firstName}`}
        description={`Here's what's happening at ${school?.name} today.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/attendance')}>
              <CalendarCheck2 className="h-4 w-4" /> Take attendance
            </Button>
            <Button onClick={() => navigate('/fees')}>
              <Plus className="h-4 w-4" /> New invoice
            </Button>
          </>
        }
      />

      <TrialBanner school={school} />
      <SetupChecklist data={data} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active students"
          value={formatNumber(data.counts?.students)}
          hint={`Across ${data.counts?.classes || 0} classes`}
          icon={Users}
          tone="brand"
        />
        <StatCard
          label="Attendance today"
          value={`${data.counts?.attendanceToday || 0}%`}
          hint={data.counts?.attendanceToday ? 'Average across marked classes' : 'Not marked yet today'}
          icon={UserCheck}
          tone="sky"
        />
        <StatCard
          label="Fees collected"
          value={formatCurrency(data.fees?.collected)}
          hint={`${data.fees?.collectionRate || 0}% of ${formatCurrency(data.fees?.billed)} billed`}
          icon={Wallet}
          tone="violet"
        />
        <StatCard
          label="Outstanding fees"
          value={formatCurrency(data.fees?.outstanding)}
          hint={`${pendingInvoices?.count || 0} unpaid invoice${
            pendingInvoices?.count === 1 ? '' : 's'
          }`}
          icon={Receipt}
          tone="rose"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-brand-950">Student population</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">Active students by class</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-semibold text-slate-500">
                {formatNumber(data.counts?.students)} total
              </span>
              <Badge tone="brand" dot>
                Current term
              </Badge>
            </div>
          </div>
          <div className="h-[260px] px-3 pb-3 pt-5">
            {data.enrollmentByClass?.some((row) => row.students > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.enrollmentByClass} barSize={34}>
                  <CartesianGrid
                    strokeDasharray="4 4"
                    vertical={false}
                    stroke="var(--color-slate-200)"
                  />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: 'var(--color-slate-500)' }}
                    dy={6}
                  />
                  <YAxis
                    width={30}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: 'var(--color-slate-400)' }}
                  />
                  <Tooltip
                    content={<ChartTooltip />}
                    cursor={{ fill: 'var(--color-slate-100)' }}
                  />
                  <Bar
                    dataKey="students"
                    fill="var(--color-brand-600)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={Users}
                title="No students yet"
                description="Add students to see your class population here."
                className="h-full py-6"
                action={<Button onClick={() => navigate('/students')}>Add students</Button>}
              />
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="font-display text-base font-bold text-brand-950">Fee collection</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">Current term</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/fees')}
              className="text-[11px] font-bold text-brand-700 hover:text-brand-800"
            >
              Manage
            </button>
          </div>
          <div className="px-5 pb-5 pt-4">
            <div className="relative mx-auto h-[170px] max-w-[220px]">
              {pieData.some((row) => row.value > 0) ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        innerRadius={58}
                        outerRadius={78}
                        startAngle={90}
                        endAngle={-270}
                        strokeWidth={0}
                      >
                        {pieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <p className="text-2xl font-display font-bold tracking-tight text-slate-900">
                      {data.fees?.collectionRate || 0}%
                    </p>
                    <p className="text-[10px] font-medium text-slate-400">collected</p>
                  </div>
                </>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <CircleDollarSign className="mb-2 h-7 w-7 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-500">No invoices for this term</p>
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-brand-700" /> Collected
                </span>
                <span className="font-bold text-slate-800">{formatCurrency(data.fees?.collected)}</span>
              </div>
              <div className="flex items-center justify-between text-[12px]">
                <span className="flex items-center gap-2 text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-slate-200" /> Outstanding
                </span>
                <span className="font-bold text-slate-800">
                  {formatCurrency(data.fees?.outstanding)}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[12px]">
                <span className="text-slate-500">Invoices</span>
                <span className="font-bold text-slate-800">{data.fees?.invoiceCount || 0}</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-brand-950">Attendance this week</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Daily present + late rate across the school
              </p>
            </div>
            <Badge tone={averageAttendance >= 85 ? 'success' : 'warning'} dot>
              {averageAttendance}% average
            </Badge>
          </div>
          <div className="h-[230px] px-3 pb-3 pt-5">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.attendanceTrend || []}>
                <defs>
                  <linearGradient id="attendanceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-brand-500)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--color-brand-500)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="4 4"
                  vertical={false}
                  stroke="var(--color-slate-200)"
                />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 11, fill: 'var(--color-slate-500)' }}
                  dy={6}
                />
                <YAxis
                  width={34}
                  domain={[0, 100]}
                  ticks={[0, 25, 50, 75, 100]}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 10, fill: 'var(--color-slate-400)' }}
                  tickFormatter={(value) => `${value}%`}
                />
                <Tooltip content={<AttendanceTooltip />} />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="var(--color-brand-600)"
                  strokeWidth={2.5}
                  fill="url(#attendanceFill)"
                  dot={{
                    r: 3,
                    fill: 'var(--color-brand-600)',
                    strokeWidth: 2,
                    stroke: 'var(--color-paper)',
                  }}
                  activeDot={{ r: 5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <AnnouncementsCard announcements={data.announcements} />
      </div>
    </div>
  );
}

function TeacherDashboard({ data }) {
  const { user, school } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={termLabel(data.current?.term)}
        title={`${greeting()}, ${user?.firstName}`}
        description={`Your teaching workspace at ${school?.name}.`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/results')}>
              <ClipboardList className="h-4 w-4" /> Enter results
            </Button>
            <Button onClick={() => navigate('/attendance')}>
              <CalendarCheck2 className="h-4 w-4" /> Mark attendance
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="My classes" value={data.counts?.classes || 0} icon={Users} tone="brand" />
        <StatCard
          label="My students"
          value={formatNumber(data.counts?.students)}
          icon={UserCheck}
          tone="sky"
        />
        <StatCard
          label="Subjects"
          value={data.counts?.subjects || 0}
          icon={ClipboardList}
          tone="violet"
        />
        <StatCard
          label="Attendance today"
          value={`${data.counts?.attendanceToday || 0}%`}
          hint="Across your classes"
          icon={CalendarCheck2}
          tone="violet"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h3 className="font-display text-base font-bold text-brand-950">My classes</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Attendance status for {formatDate(new Date())}
              </p>
            </div>
            <Link
              to="/attendance"
              className="flex items-center gap-1 text-[11px] font-bold text-brand-700 hover:text-brand-800"
            >
              Take attendance <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {data.classes?.length ? (
            <div className="divide-y divide-slate-100">
              {data.classes.map((klass) => (
                <div
                  key={klass.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-sm font-display font-bold text-brand-700">
                      {klass.name.replace(/[^0-9A-Za-z]/g, '').slice(0, 3)}
                    </span>
                    <div>
                      <p className="text-[13px] font-bold text-slate-800">{klass.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {klass.students} student{klass.students === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-28">
                      <div className="mb-1 flex items-center justify-between text-[9.5px] text-slate-400">
                        <span>{klass.attendance?.marked ? 'Present' : 'Not marked'}</span>
                        <span>{klass.attendance?.marked ? `${klass.attendance.rate}%` : '—'}</span>
                      </div>
                      <ProgressBar
                        value={klass.attendance?.marked ? klass.attendance.rate : 0}
                        className="h-1.5"
                        barClassName={
                          klass.attendance?.rate >= 85
                            ? 'bg-brand-500'
                            : klass.attendance?.marked
                              ? 'bg-amber-500'
                              : 'bg-slate-200'
                        }
                      />
                    </div>
                    <Button
                      variant={klass.attendance?.marked ? 'secondary' : 'soft'}
                      size="sm"
                      onClick={() => navigate(`/attendance?classId=${klass.id}`)}
                    >
                      {klass.attendance?.marked ? 'Review' : 'Mark now'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title="No classes assigned yet"
              description="Your school admin will assign classes to you. Check back later."
              className="py-10"
            />
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
                <ClipboardList className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[13px] font-bold text-slate-800">Result entry</p>
                <p className="text-[11px] text-slate-500">Record CA and exam scores</p>
              </div>
            </div>
            <p className="mt-3 text-[12px] leading-5 text-slate-500">
              {data.staff?.subjects?.length
                ? `You teach ${data.staff.subjects.map((subject) => subject.name).join(', ')}.`
                : 'Your subject assignments will appear here once set up.'}
            </p>
            <Button className="mt-4 w-full" variant="soft" onClick={() => navigate('/results')}>
              Open result sheets <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>

          <AnnouncementsCard announcements={data.announcements} compact />
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['overview'],
    queryFn: () => api.get('/school/overview').then((response) => response.data),
  });

  if (isLoading) return <DashboardSkeleton />;
  if (isError) {
    return (
      <div className="space-y-5">
        <PageHeader title="Dashboard" description="Your school at a glance." />
        <ErrorPanel message={getErrorMessage(error)} onRetry={refetch} />
      </div>
    );
  }

  return data.role === 'teacher' ? <TeacherDashboard data={data} /> : <AdminDashboard data={data} />;
}
