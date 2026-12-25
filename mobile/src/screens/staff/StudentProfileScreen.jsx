import { useState } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../lib/useAction';
import { useToast } from '../../context/ToastContext';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  KeyValue,
  LoadingState,
  Screen,
  SectionHeader,
  Segmented,
  StackHeader,
} from '../../components/UI';
import {
  classLabel,
  formatDate,
  money,
  statusLabel,
  termLabel,
} from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const statusTones = {
  active: 'success',
  graduated: 'info',
  withdrawn: 'warning',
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

const tabs = [
  { value: 'overview', label: 'Overview' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'results', label: 'Results' },
  { value: 'fees', label: 'Fees' },
];

export default function StudentProfileScreen() {
  useTheme();
  const route = useRoute();
  const navigation = useNavigation();
  const { user } = useAuth();
  const { run, pending } = useAction();
  const { show } = useToast();
  const { studentId } = route.params || {};
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState('overview');

  const detail = useQuery({
    queryKey: ['student', studentId],
    queryFn: () => api.get(`/students/${studentId}`),
    enabled: Boolean(studentId),
  });

  const data = detail.data;
  const student = data?.student;
  const attendance = data?.attendance || { summary: {}, records: [] };
  const results = data?.results || [];
  const fees = data?.fees;
  const term = data?.current?.term;

  const refreshControl = (
    <RefreshControl
      refreshing={detail.isRefetching}
      onRefresh={detail.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  function confirmArchive() {
    Alert.alert(
      'Archive this student?',
      'The student will be marked as withdrawn. Historical records are preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            const result = await run(() => api.delete(`/students/${studentId}`), {
              success: 'Student archived. Records are preserved.',
              invalidate: [['students'], ['overview'], ['student', studentId]],
            });
            if (result) navigation.goBack();
          },
        },
      ]
    );
  }

  if (detail.isLoading) {
    return (
      <Screen refreshControl={refreshControl}>
        <StackHeader title="Student profile" />
        <LoadingState label="Loading student record…" />
      </Screen>
    );
  }

  if (detail.isError || !student) {
    return (
      <Screen refreshControl={refreshControl}>
        <StackHeader title="Student profile" />
        <ErrorState message={getErrorMessage(detail.error)} onRetry={detail.refetch} />
      </Screen>
    );
  }

  const attendanceSummary = attendance.summary || {};
  const feeSummary = fees?.summary;
  const visibleTabs = isAdmin ? tabs : tabs.filter((entry) => entry.value !== 'fees');

  return (
    <Screen refreshControl={refreshControl}>
      <StackHeader
        title="Student profile"
        subtitle={`${student.admissionNo} · ${classLabel(student.class)}`}
        right={
          isAdmin ? (
            <Button
              size="sm"
              variant="secondary"
              onPress={() => navigation.navigate('StudentForm', { student })}
            >
              Edit
            </Button>
          ) : null
        }
      />

      <Card style={styles.hero} padded={false}>
        <View style={styles.heroInner}>
          <Avatar person={student} uri={student.photoUrl} size={62} />
          <View style={styles.flex}>
            <Text style={styles.name}>
              {student.firstName} {student.middleName} {student.lastName}
            </Text>
            <Text style={styles.heroMeta}>
              {classLabel(student.class)} · {statusLabel(student.gender)}
              {student.house ? ` · ${student.house} house` : ''}
            </Text>
            <View style={styles.heroBadges}>
              <Badge toneName={statusTones[student.status] || 'neutral'} dot>
                {student.status}
              </Badge>
            </View>
          </View>
        </View>
        <View style={styles.heroActions}>
          <Button
            size="sm"
            variant="soft"
            onPress={() =>
              navigation.navigate('ReportCard', {
                studentId: student.id,
                studentName: student.fullName,
              })
            }
            icon={<Ionicons name="document-text-outline" size={15} color={colors.brand800} />}
          >
            Report card
          </Button>
        </View>
      </Card>

      <Segmented
        options={visibleTabs}
        value={tab}
        onChange={setTab}
        style={{ marginTop: 14 }}
      />

      {tab === 'overview' ? (
        <>
          <SectionHeader title="Student information" />
          <Card>
            <View style={styles.grid}>
              <KeyValue label="Admission number" value={student.admissionNo} style={styles.gridItem} />
              <KeyValue label="Admission date" value={formatDate(student.admissionDate)} style={styles.gridItem} />
              <KeyValue label="Date of birth" value={formatDate(student.dateOfBirth)} style={styles.gridItem} />
              <KeyValue label="Class" value={classLabel(student.class)} style={styles.gridItem} />
              <KeyValue label="Status" value={statusLabel(student.status)} style={styles.gridItem} />
              <KeyValue label="House" value={student.house} style={styles.gridItem} />
            </View>
            {student.address ? (
              <>
                <Divider />
                <KeyValue label="Home address" value={student.address} />
              </>
            ) : null}
            {student.medicalNotes ? (
              <>
                <Divider />
                <KeyValue label="Medical notes (staff only)" value={student.medicalNotes} />
              </>
            ) : null}
          </Card>

          <SectionHeader title="Parent / guardian" />
          <Card>
            <KeyValue label="Full name" value={student.guardian?.name} />
            <View style={styles.grid}>
              <KeyValue label="Relationship" value={statusLabel(student.guardian?.relationship)} style={styles.gridItem} />
              <KeyValue label="Phone" value={student.guardian?.phone} style={styles.gridItem} />
              <KeyValue label="Email" value={student.guardian?.email} style={styles.gridItem} />
              <KeyValue label="Occupation" value={student.guardian?.occupation} style={styles.gridItem} />
            </View>
            {student.guardian?.address ? (
              <>
                <Divider />
                <KeyValue label="Guardian address" value={student.guardian.address} />
              </>
            ) : null}
          </Card>

          <SectionHeader title="This term at a glance" subtitle={termLabel(term)} />
          <View style={styles.statsRow}>
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{attendanceSummary.rate || 0}%</Text>
              <Text style={styles.statLabel}>Attendance</Text>
              <Text style={styles.statHint}>
                {attendanceSummary.present || 0} present · {attendanceSummary.absent || 0} absent
              </Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{results.length}</Text>
              <Text style={styles.statLabel}>Subjects</Text>
              <Text style={styles.statHint}>
                {results.length
                  ? `${Math.round(results.reduce((sum, entry) => sum + entry.total, 0) / results.length)}% average`
                  : 'No scores yet'}
              </Text>
            </Card>
            {isAdmin ? (
              <Card style={styles.statCard}>
                <Text style={styles.statValue}>
                  {feeSummary ? money(feeSummary.outstanding) : money(0)}
                </Text>
                <Text style={styles.statLabel}>Outstanding fees</Text>
                <Text style={styles.statHint}>{termLabel(term)}</Text>
              </Card>
            ) : null}
          </View>
        </>
      ) : null}

      {tab === 'attendance' ? (
        <>
          <SectionHeader title="Attendance summary" subtitle={termLabel(term)} />
          <View style={styles.statsRow}>
            {['present', 'absent', 'late', 'excused'].map((status) => (
              <Card key={status} style={styles.miniStat}>
                <Text style={styles.miniValue}>{attendanceSummary[status] || 0}</Text>
                <Text style={styles.miniLabel}>{statusLabel(status)}</Text>
              </Card>
            ))}
          </View>
          <Card style={{ marginTop: 12 }}>
            <View style={styles.rateRow}>
              <View style={styles.flex}>
                <Text style={styles.rateValue}>{attendanceSummary.rate || 0}%</Text>
                <Text style={styles.rateLabel}>
                  Present + late across {attendanceSummary.total || 0} marked days
                </Text>
              </View>
              <View style={styles.rateIcon}>
                <Ionicons name="calendar-clear-outline" size={22} color={colors.brand700} />
              </View>
            </View>
          </Card>

          <SectionHeader title="Recent records" subtitle="Latest 20 attendance entries" />
          {attendance.records?.length ? (
            <Card padded={false}>
              {attendance.records.map((record, index) => (
                <View
                  key={`${record.date}-${index}`}
                  style={[styles.listRow, index > 0 && styles.rowBorder]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>{formatDate(record.date)}</Text>
                    {record.remark ? (
                      <Text style={styles.rowSubtitle}>{record.remark}</Text>
                    ) : null}
                  </View>
                  <Badge toneName={attendanceTones[record.status] || 'neutral'} dot>
                    {record.status}
                  </Badge>
                </View>
              ))}
            </Card>
          ) : (
            <Card>
              <EmptyState
                icon="calendar-outline"
                title="No attendance yet"
                description="Attendance marked by a teacher will appear here."
                style={{ paddingVertical: 22 }}
              />
            </Card>
          )}
        </>
      ) : null}

      {tab === 'results' ? (
        <>
          <SectionHeader
            title="Results this term"
            subtitle={termLabel(term)}
            action={
              <Button
                size="sm"
                variant="soft"
                onPress={() =>
                  navigation.navigate('ReportCard', {
                    studentId: student.id,
                    studentName: student.fullName,
                  })
                }
              >
                Full report
              </Button>
            }
          />
          {results.length ? (
            <Card padded={false}>
              {results.map((result, index) => (
                <View
                  key={result.id || index}
                  style={[styles.listRow, index > 0 && styles.rowBorder]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>{result.subject?.name || 'Subject'}</Text>
                    <Text style={styles.rowSubtitle}>
                      CA1 {result.scores?.ca1 ?? 0} · CA2 {result.scores?.ca2 ?? 0} · Exam{' '}
                      {result.scores?.exam ?? 0}
                    </Text>
                  </View>
                  <View style={styles.scoreBlock}>
                    <Text style={styles.score}>{result.total}</Text>
                    <Badge toneName={result.status === 'published' ? 'success' : 'warning'}>
                      {result.grade || result.status}
                    </Badge>
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <Card>
              <EmptyState
                icon="document-text-outline"
                title="No results recorded"
                description="Scores entered by a teacher will appear here once available."
                style={{ paddingVertical: 22 }}
              />
            </Card>
          )}
        </>
      ) : null}

      {isAdmin && tab === 'fees' ? (
        <>
          <SectionHeader title="Fees this term" subtitle={termLabel(term)} />
          <Card>
            <View style={styles.grid}>
              <KeyValue label="Billed" value={money(feeSummary?.billed)} style={styles.gridItem} />
              <KeyValue label="Paid" value={money(feeSummary?.paid)} style={styles.gridItem} />
              <KeyValue
                label="Outstanding"
                value={money(feeSummary?.outstanding)}
                style={styles.gridItem}
              />
              <KeyValue
                label="Invoices"
                value={fees?.invoices?.length || 0}
                style={styles.gridItem}
              />
            </View>
          </Card>

          <SectionHeader title="Invoices" />
          {fees?.invoices?.length ? (
            <View style={styles.stack}>
              {fees.invoices.map((invoice) => (
                <Card
                  key={invoice.id}
                  onPress={() => navigation.navigate('InvoiceDetail', { invoiceId: invoice.id })}
                  style={styles.invoiceCard}
                >
                  <View style={styles.listRow}>
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle}>{invoice.title}</Text>
                      <Text style={styles.rowSubtitle}>
                        {money(invoice.total)} · paid {money(invoice.amountPaid)}
                      </Text>
                    </View>
                    <Badge toneName={invoiceTones[invoice.status] || 'neutral'} dot>
                      {invoice.status}
                    </Badge>
                    <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
                  </View>
                </Card>
              ))}
            </View>
          ) : (
            <Card>
              <EmptyState
                icon="receipt-outline"
                title="No invoices"
                description="Create an invoice from the Fees tab to bill this student."
                style={{ paddingVertical: 22 }}
              />
            </Card>
          )}
        </>
      ) : null}

      {isAdmin ? (
        <Button
          variant="ghost"
          onPress={confirmArchive}
          disabled={pending}
          textStyle={{ color: colors.danger }}
          style={{ marginTop: 18 }}
        >
          Archive student
        </Button>
      ) : null}

    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  hero: { overflow: 'hidden' },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 16,
    backgroundColor: colors.chalk,
  },
  name: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 17,
    letterSpacing: -0.3,
    color: colors.white,
  },
  heroMeta: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: 'rgba(216,239,226,0.6)',
  },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 9 },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    backgroundColor: colors.card,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  gridItem: { width: '50%' },
  row: { flexDirection: 'row', gap: 10 },
  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: { flex: 1, minWidth: 105, padding: 12 },
  statValue: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 18,
    letterSpacing: -0.4,
    color: colors.text,
  },
  statLabel: { marginTop: 2, fontFamily: fonts.bold, fontSize: 10, color: colors.muted },
  statHint: { marginTop: 3, fontFamily: fonts.regular, fontSize: 8.5, color: colors.subtle },
  miniStat: { flex: 1, minWidth: 70, padding: 10, alignItems: 'center' },
  miniValue: { fontFamily: fonts.display, fontWeight: '700', fontSize: 17, color: colors.text },
  miniLabel: { marginTop: 1, fontFamily: fonts.semibold, fontSize: 8.5, color: colors.muted },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rateValue: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 28,
    letterSpacing: -0.8,
    color: colors.text,
  },
  rateLabel: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10.5, color: colors.muted },
  rateIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.brand50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  rowSubtitle: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    color: colors.muted,
    lineHeight: 14,
  },
  scoreBlock: { alignItems: 'flex-end', gap: 3 },
  score: { fontFamily: fonts.display, fontWeight: '700', fontSize: 15, color: colors.text },
  stack: { gap: 8 },
  invoiceCard: { padding: 0, borderRadius: radius.md },
}));
