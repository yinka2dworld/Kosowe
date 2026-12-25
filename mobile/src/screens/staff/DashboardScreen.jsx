import { useQuery } from '@tanstack/react-query';
import {
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  InfoBanner,
  LoadingState,
  PageHeader,
  ProgressBar,
  Screen,
  SectionHeader,
  StatTile,
} from '../../components/UI';
import {
  compactMoney,
  formatDate,
  greeting,
  money,
  plural,
  termLabel,
} from '../../lib/format';
import { colors, fonts, radius, shadow, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

function TrialBanner({ school }) {
  const navigation = useNavigation();
  const { trialDays, trialTerms, trialSessions } = useAuth();
  const subscription = school?.subscription;
  if (!subscription || subscription.status !== 'trialing' || !subscription.hasAccess) return null;

  const totalDays = subscription.trialDurationDays || trialDays || 270;
  const daysLeft = subscription.trialDaysLeft || 0;

  return (
    <LinearGradient colors={[colors.chalk, colors.chalkLight]} style={styles.trial}>
      <View style={styles.trialGlow} />
      <View style={styles.trialTop}>
        <View style={styles.trialPill}>
          <Text style={styles.trialPillText}>FREE TRIAL</Text>
        </View>
        <Text style={styles.trialMeta}>
          {trialSessions}-session ({trialTerms}-term) · no card required
        </Text>
      </View>
      <Text style={styles.trialTitle}>
        {daysLeft} day{daysLeft === 1 ? '' : 's'} left in your free trial
      </Text>
      <Text style={styles.trialText}>
        Choose a plan before {formatDate(subscription.trialEndsAt)} to keep everything running.
      </Text>
      <ProgressBar
        value={Math.min(100, (daysLeft / totalDays) * 100)}
        color="#e0a84a"
        trackColor="rgba(255,255,255,0.14)"
        style={{ marginTop: 13 }}
      />
      <View style={styles.trialFooter}>
        <Text style={styles.trialDays}>
          {Math.max(0, totalDays - daysLeft)} of {totalDays} days used
        </Text>
        <Button
          size="sm"
          variant="secondary"
          onPress={() => navigation.navigate('Billing')}
          style={styles.trialButton}
          textStyle={{ color: colors.chalk }}
        >
          Choose a plan
        </Button>
      </View>
    </LinearGradient>
  );
}

function SetupChecklist({ data }) {
  const navigation = useNavigation();
  const steps = [
    {
      label: 'Set up academic session & term',
      description: 'Your calendar powers attendance, results and fees.',
      done: Boolean(data?.current?.term),
      screen: 'Academics',
    },
    {
      label: 'Create your classes',
      description: 'Add class levels, arms and form teachers.',
      done: (data?.counts?.classes || 0) > 0,
      screen: 'Academics',
    },
    {
      label: 'Admit your first students',
      description: 'Add students and their guardian contacts.',
      done: (data?.counts?.students || 0) > 0,
      screen: 'Students',
    },
    {
      label: 'Add your staff',
      description: 'Give teachers accounts and class assignments.',
      done: (data?.counts?.staff || 0) > 0,
      screen: 'Staff',
    },
  ];
  const remaining = steps.filter((step) => !step.done).length;
  if (!remaining) return null;

  return (
    <Card style={styles.setup}>
      <View style={styles.setupHeader}>
        <Badge toneName="warning" dot>
          {plural(remaining, 'step')} to go
        </Badge>
        <Text style={styles.setupTitle}>Finish setting up your school</Text>
        <Text style={styles.setupText}>
          A few quick steps and your team can start marking attendance, recording results and
          collecting fees.
        </Text>
      </View>
      <View style={styles.setupSteps}>
        {steps.map((step, index) => (
          <View
            key={step.label}
            style={[styles.setupStep, step.done && styles.setupStepDone]}
          >
            <View
              style={[
                styles.setupStepIcon,
                step.done ? styles.setupStepIconDone : styles.setupStepIconPending,
              ]}
            >
              {step.done ? (
                <Ionicons name="checkmark" size={12} color={colors.success} />
              ) : (
                <Text style={styles.setupStepNumber}>{index + 1}</Text>
              )}
            </View>
            <View style={styles.flex}>
              <Text style={[styles.setupStepLabel, step.done && styles.setupStepLabelDone]}>
                {step.label}
              </Text>
              <Text style={styles.setupStepDescription}>{step.description}</Text>
            </View>
            {!step.done ? (
              <Ionicons
                name="arrow-forward"
                size={15}
                color={colors.brand700}
                onPress={() => navigation.navigate(step.screen)}
              />
            ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}

function EnrollmentCard({ rows, total }) {
  const max = Math.max(1, ...rows.map((row) => row.students));
  return (
    <Card>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>Student population</Text>
          <Text style={styles.cardSubtitle}>Active students by class</Text>
        </View>
        <Badge toneName="brand" dot>
          {total} total
        </Badge>
      </View>
      {rows.length && rows.some((row) => row.students > 0) ? (
        <View style={styles.barList}>
          {rows.map((row, index) => (
            <View key={row.id || row.name} style={styles.barRow}>
              <Text style={styles.barLabel} numberOfLines={1}>
                {row.name}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    {
                      width: `${Math.max(4, (row.students / max) * 100)}%`,
                      opacity: 1 - Math.min(index * 0.04, 0.25),
                    },
                  ]}
                />
              </View>
              <Text style={styles.barValue}>{row.students}</Text>
            </View>
          ))}
        </View>
      ) : (
        <EmptyState
          icon="people-outline"
          title="No students yet"
          description="Add students to see your class population here."
          style={{ paddingVertical: 20 }}
        />
      )}
    </Card>
  );
}

function AttendanceWeekCard({ trend = [] }) {
  const marked = trend.filter((day) => day.marked);
  const average = marked.length
    ? Math.round(marked.reduce((sum, day) => sum + day.rate, 0) / marked.length)
    : 0;

  return (
    <Card>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>Attendance this week</Text>
          <Text style={styles.cardSubtitle}>Present + late rate across the school</Text>
        </View>
        <Badge toneName={average >= 85 ? 'success' : 'warning'} dot>
          {average}%
        </Badge>
      </View>
      <View style={styles.weekChart}>
        {trend.map((day) => (
          <View key={day.label + String(day.date)} style={styles.weekColumn}>
            <View style={styles.weekBarWrap}>
              <View
                style={[
                  styles.weekBar,
                  {
                    height: day.marked ? `${Math.max(6, day.rate)}%` : 6,
                    backgroundColor: day.marked
                      ? day.rate >= 85
                        ? colors.brand600
                        : colors.brand300
                      : colors.border,
                  },
                ]}
              />
            </View>
            <Text style={styles.weekRate}>{day.marked ? `${day.rate}%` : '—'}</Text>
            <Text style={styles.weekLabel}>{day.label}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function FeesCard({ fees }) {
  const navigation = useNavigation();
  return (
    <Card>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>Fee collection</Text>
          <Text style={styles.cardSubtitle}>Current term</Text>
        </View>
        <Button size="sm" variant="ghost" onPress={() => navigation.navigate('Fees')}>
          Manage
        </Button>
      </View>
      <View style={styles.collectionTop}>
        <View>
          <Text style={styles.collectionRate}>{fees?.collectionRate || 0}%</Text>
          <Text style={styles.collectionLabel}>collected</Text>
        </View>
        <View style={styles.collectionAmounts}>
          <Text style={styles.collectionBilled}>of {money(fees?.billed)} billed</Text>
          <Text style={styles.collectionInvoices}>{fees?.invoiceCount || 0} invoices</Text>
        </View>
      </View>
      <ProgressBar value={fees?.collectionRate || 0} style={{ marginTop: 12 }} />
      <View style={styles.collectionRows}>
        <View style={styles.collectionRow}>
          <View style={styles.collectionDotRow}>
            <View style={[styles.dot, { backgroundColor: colors.brand700 }]} />
            <Text style={styles.collectionRowLabel}>Collected</Text>
          </View>
          <Text style={styles.collectionRowValue}>{compactMoney(fees?.collected)}</Text>
        </View>
        <View style={styles.collectionRow}>
          <View style={styles.collectionDotRow}>
            <View style={[styles.dot, { backgroundColor: colors.borderStrong }]} />
            <Text style={styles.collectionRowLabel}>Outstanding</Text>
          </View>
          <Text style={styles.collectionRowValue}>{compactMoney(fees?.outstanding)}</Text>
        </View>
      </View>
    </Card>
  );
}

function AnnouncementPreview({ announcements = [] }) {
  const navigation = useNavigation();
  return (
    <Card padded={false}>
      <View style={styles.cardHeaderPadded}>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>Announcements</Text>
          <Text style={styles.cardSubtitle}>Latest news from your school</Text>
        </View>
        <Button size="sm" variant="ghost" onPress={() => navigation.navigate('Announcements')}>
          View all
        </Button>
      </View>
      {announcements.length ? (
        announcements.slice(0, 4).map((item, index) => (
          <View
            key={item.id}
            style={[styles.announcementRow, index > 0 && styles.rowBorder]}
          >
            <View style={styles.announcementIcon}>
              <Ionicons
                name={item.pinned ? 'megaphone' : 'calendar-clear'}
                size={15}
                color={colors.brand700}
              />
            </View>
            <View style={styles.flex}>
              <View style={styles.announcementTitleRow}>
                {item.pinned ? <Badge toneName="warning">Pinned</Badge> : null}
                <Text style={styles.announcementTitle} numberOfLines={1}>
                  {item.title}
                </Text>
              </View>
              <Text style={styles.announcementBody} numberOfLines={1}>
                {item.body}
              </Text>
              <Text style={styles.announcementMeta}>
                {formatDate(item.publishedAt)} {item.class?.name ? `· ${item.class.name}` : ''}
              </Text>
            </View>
          </View>
        ))
      ) : (
        <EmptyState
          icon="megaphone-outline"
          title="No announcements yet"
          description="Publish school news to keep your staff informed."
          style={{ paddingVertical: 22 }}
        />
      )}
    </Card>
  );
}

function QuickActions({ isAdmin }) {
  const navigation = useNavigation();
  const actions = [
    { label: 'Attendance', icon: 'calendar-outline', screen: 'Attendance' },
    { label: 'Results', icon: 'document-text-outline', screen: 'Results' },
    ...(isAdmin
      ? [
          { label: 'New invoice', icon: 'receipt-outline', screen: 'InvoiceCreate' },
          { label: 'Billing', icon: 'card-outline', screen: 'Billing' },
        ]
      : []),
  ];

  return (
    <View style={styles.quickRow}>
      {actions.map((action) => (
        <Button
          key={action.screen}
          variant="secondary"
          size="sm"
          onPress={() => navigation.navigate(action.screen)}
          icon={<Ionicons name={action.icon} size={15} color={colors.brand700} />}
          style={styles.quickButton}
          textStyle={{ fontSize: 11 }}
        >
          {action.label}
        </Button>
      ))}
    </View>
  );
}

function AdminDashboard({ data }) {
  const { user, school } = useAuth();
  const subscription = school?.subscription;
  const paused = subscription && !subscription.hasAccess;
  const pendingInvoices = (data.feeStatus || []).find((row) => row.status === 'unpaid');

  return (
    <>
      <PageHeader
        eyebrow={`${termLabel(data.current?.term)} · ${formatDate(new Date())}`}
        title={`${greeting()}, ${user?.firstName}`}
        description={`Here's what's happening at ${school?.name} today.`}
      />
      <QuickActions isAdmin />
      <TrialBanner school={school} />
      {paused ? (
        <InfoBanner toneName="danger" icon="lock-closed" title="Subscription paused">
          Access to your school data and features is paused. Renew your plan from
          Billing to unlock everything again.
        </InfoBanner>
      ) : null}
      <SetupChecklist data={data} />

      <View style={styles.statsGrid}>
        <StatTile
          label="Active students"
          value={data.counts?.students || 0}
          hint={`Across ${data.counts?.classes || 0} classes`}
          icon="people-outline"
          toneName="brand"
          style={styles.stat}
        />
        <StatTile
          label="Attendance today"
          value={`${data.counts?.attendanceToday || 0}%`}
          hint={data.counts?.attendanceToday ? 'Across marked classes' : 'Not marked yet today'}
          icon="checkmark-done-outline"
          toneName="info"
          style={styles.stat}
        />
        <StatTile
          label="Fees collected"
          value={compactMoney(data.fees?.collected)}
          hint={`${data.fees?.collectionRate || 0}% of billed`}
          icon="wallet-outline"
          toneName="success"
          style={styles.stat}
        />
        <StatTile
          label="Outstanding fees"
          value={compactMoney(data.fees?.outstanding)}
          hint={plural(pendingInvoices?.count || 0, 'unpaid invoice')}
          icon="receipt-outline"
          toneName="danger"
          style={styles.stat}
        />
      </View>

      <View style={styles.stack}>
        <EnrollmentCard rows={data.enrollmentByClass || []} total={data.counts?.students || 0} />
        <FeesCard fees={data.fees} />
        <AttendanceWeekCard trend={data.attendanceTrend || []} />
        <AnnouncementPreview announcements={data.announcements || []} />
      </View>
    </>
  );
}

function TeacherDashboard({ data }) {
  const { user, school } = useAuth();
  const navigation = useNavigation();
  const subscription = school?.subscription;
  const paused = subscription && !subscription.hasAccess;

  return (
    <>
      <PageHeader
        eyebrow={`${termLabel(data.current?.term)} · ${formatDate(new Date())}`}
        title={`${greeting()}, ${user?.firstName}`}
        description={`Here's your teaching day at ${school?.name}.`}
      />
      <QuickActions />
      {paused ? (
        <InfoBanner toneName="danger" icon="lock-closed" title="Subscription paused">
          Access to your school's data and features is paused until the admin renews.
        </InfoBanner>
      ) : null}

      <View style={styles.statsGrid}>
        <StatTile
          label="My classes"
          value={data.counts?.classes || 0}
          hint="Assigned to you"
          icon="school-outline"
          toneName="brand"
          style={styles.stat}
        />
        <StatTile
          label="My students"
          value={data.counts?.students || 0}
          hint="Across your classes"
          icon="people-outline"
          toneName="info"
          style={styles.stat}
        />
        <StatTile
          label="Subjects"
          value={data.counts?.subjects || 0}
          hint="You teach"
          icon="book-outline"
          toneName="success"
          style={styles.stat}
        />
        <StatTile
          label="Attendance today"
          value={`${data.counts?.attendanceToday || 0}%`}
          hint={data.counts?.attendanceToday ? 'Marked so far' : 'Not marked yet'}
          icon="checkmark-done-outline"
          toneName="warning"
          style={styles.stat}
        />
      </View>

      <SectionHeader title="My classes" subtitle="Mark attendance in one tap" />
      {(data.classes || []).length ? (
        (data.classes || []).map((klass) => (
          <Card key={klass.id} style={styles.classCard}>
            <View style={styles.classRow}>
              <View style={styles.classAvatar}>
                <Text style={styles.classAvatarText}>
                  {String(klass.name || 'C')
                    .split(' ')
                    .filter(Boolean)
                    .slice(0, 2)
                    .map((part) => part[0])
                    .join('')
                    .toUpperCase()}
                </Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.className}>{klass.name}</Text>
                <Text style={styles.classMeta}>
                  {plural(klass.students || 0, 'student')} ·{' '}
                  {klass.attendance?.marked
                    ? `${klass.attendance.rate}% present today`
                    : 'Attendance not marked'}
                </Text>
              </View>
              <Button
                size="sm"
                variant={klass.attendance?.marked ? 'secondary' : 'soft'}
                onPress={() => navigation.navigate('Attendance', { classId: klass.id })}
              >
                {klass.attendance?.marked ? 'Review' : 'Mark'}
              </Button>
            </View>
            {klass.attendance?.marked ? (
              <ProgressBar value={klass.attendance.rate} style={{ marginTop: 11 }} />
            ) : null}
          </Card>
        ))
      ) : (
        <Card>
          <EmptyState
            icon="school-outline"
            title="No classes assigned yet"
            description="Ask your school admin to assign classes to your staff profile."
            style={{ paddingVertical: 20 }}
          />
        </Card>
      )}

      <View style={styles.stack}>
        <AnnouncementPreview announcements={data.announcements || []} />
      </View>
    </>
  );
}

export default function DashboardScreen() {
  useTheme();
  const { refreshMe } = useAuth();
  const overview = useQuery({
    queryKey: ['overview'],
    queryFn: () => api.get('/school/overview'),
  });

  async function refresh() {
    await Promise.all([overview.refetch(), refreshMe().catch(() => {})]);
  }

  const refreshControl = (
    <RefreshControl
      refreshing={overview.isRefetching}
      onRefresh={refresh}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  if (overview.isLoading) {
    return (
      <Screen refreshControl={refreshControl}>
        <LoadingState label="Preparing your dashboard…" />
      </Screen>
    );
  }

  if (overview.isError) {
    return (
      <Screen refreshControl={refreshControl}>
        <ErrorState message={getErrorMessage(overview.error)} onRetry={overview.refetch} />
      </Screen>
    );
  }

  return (
    <Screen refreshControl={refreshControl}>
      {overview.data?.role === 'teacher' ? (
        <TeacherDashboard data={overview.data} />
      ) : (
        <AdminDashboard data={overview.data} />
      )}
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  stack: { gap: 14, marginTop: 14 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  stat: { width: '48.3%' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  quickButton: { flexGrow: 1, minWidth: 100 },

  trial: {
    borderRadius: radius.lg,
    padding: 16,
    marginBottom: 14,
    overflow: 'hidden',
  },
  trialGlow: {
    position: 'absolute',
    right: -40,
    top: -60,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(39,145,94,0.35)',
  },
  trialTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trialPill: {
    backgroundColor: 'rgba(240,180,41,0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
  },
  trialPillText: {
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 1,
    color: '#f6d38a',
  },
  trialMeta: { fontFamily: fonts.medium, fontSize: 9.5, color: 'rgba(255,255,255,0.5)' },
  trialTitle: {
    marginTop: 8,
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.white,
    letterSpacing: -0.2,
  },
  trialText: {
    marginTop: 4,
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 17,
    color: 'rgba(216,239,226,0.65)',
  },
  trialFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 10,
  },
  trialDays: { fontFamily: fonts.semibold, fontSize: 9.5, color: 'rgba(255,255,255,0.4)' },
  trialButton: { backgroundColor: colors.white, borderColor: colors.white, height: 34 },

  setup: { marginBottom: 4 },
  setupHeader: { marginBottom: 12 },
  setupTitle: {
    marginTop: 8,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 16,
    color: colors.text,
    letterSpacing: -0.3,
  },
  setupText: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.muted,
  },
  setupSteps: { gap: 7 },
  setupStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm + 2,
    padding: 10,
    backgroundColor: colors.card,
  },
  setupStepDone: { borderColor: colors.successBorder, backgroundColor: colors.successSoft },
  setupStepIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupStepIconPending: { backgroundColor: colors.brand100 },
  setupStepIconDone: { backgroundColor: colors.successSoft },
  setupStepNumber: { fontFamily: fonts.bold, fontSize: 9.5, color: colors.brand700 },
  setupStepLabel: { fontFamily: fonts.semibold, fontSize: 11.5, color: colors.text },
  setupStepLabelDone: { color: colors.successText },
  setupStepDescription: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    lineHeight: 14,
    color: colors.muted,
  },

  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  cardHeaderPadded: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 15,
    paddingBottom: 10,
  },
  cardTitle: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
  cardSubtitle: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10.5, color: colors.muted },

  barList: { gap: 9 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  barLabel: { width: 82, fontFamily: fonts.medium, fontSize: 10.5, color: colors.muted },
  barTrack: {
    flex: 1,
    height: 9,
    borderRadius: 5,
    backgroundColor: colors.brand100,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: 5, backgroundColor: colors.brand500 },
  barValue: {
    width: 28,
    textAlign: 'right',
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.text,
  },

  weekChart: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, paddingTop: 4 },
  weekColumn: { flex: 1, alignItems: 'center' },
  weekBarWrap: {
    height: 92,
    width: '100%',
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  weekBar: { width: '70%', alignSelf: 'center', borderRadius: 5, minHeight: 6 },
  weekRate: { marginTop: 4, fontFamily: fonts.bold, fontSize: 8.5, color: colors.muted },
  weekLabel: { fontFamily: fonts.medium, fontSize: 8.5, color: colors.subtle },

  collectionTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  collectionRate: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 30,
    letterSpacing: -1,
    color: colors.text,
  },
  collectionLabel: { fontFamily: fonts.medium, fontSize: 10, color: colors.subtle },
  collectionAmounts: { alignItems: 'flex-end', paddingBottom: 3 },
  collectionBilled: { fontFamily: fonts.semibold, fontSize: 11, color: colors.text },
  collectionInvoices: { marginTop: 1, fontFamily: fonts.regular, fontSize: 9.5, color: colors.subtle },
  collectionRows: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 7,
  },
  collectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  collectionDotRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  collectionRowLabel: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
  collectionRowValue: { fontFamily: fonts.bold, fontSize: 11.5, color: colors.text },

  announcementRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  announcementIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.brand50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  announcementTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  announcementTitle: {
    flexShrink: 1,
    fontFamily: fonts.semibold,
    fontSize: 11.5,
    color: colors.text,
  },
  announcementBody: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.muted,
  },
  announcementMeta: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 8.5,
    color: colors.subtle,
  },

  classCard: { marginBottom: 9, padding: 13 },
  classRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  classAvatar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.chalkLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classAvatarText: { fontFamily: fonts.display, fontWeight: '700', fontSize: 13, color: colors.white },
  className: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  classMeta: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10, color: colors.muted },
}));
