import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { useMyClasses } from '../../lib/hooks';
import { useAction } from '../../lib/useAction';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  ProgressBar,
  Screen,
  SectionHeader,
  SelectField,
  Sheet,
  StackHeader,
} from '../../components/UI';
import { addDays, formatDate, isoDate, longDate, plural } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const STATUS_META = [
  { value: 'present', label: 'Present', short: 'P', tone: 'success' },
  { value: 'absent', label: 'Absent', short: 'A', tone: 'danger' },
  { value: 'late', label: 'Late', short: 'L', tone: 'warning' },
  { value: 'excused', label: 'Excused', short: 'E', tone: 'info' },
];

export default function AttendanceScreen({ embedded = false }) {
  const { colors: themeColors, isDark } = useTheme();
  const statusColors = {
    present: themeColors.success,
    absent: themeColors.danger,
    late: themeColors.warning,
    excused: themeColors.info,
  };
  const activeStatusText = isDark ? themeColors.chalk : themeColors.white;
  const route = useRoute();
  const queryClient = useQueryClient();
  const { classes, isLoading: classesLoading } = useMyClasses();
  const { run, pending } = useAction();
  const [classId, setClassId] = useState(route.params?.classId || '');
  const [date, setDate] = useState(isoDate());
  const [statuses, setStatuses] = useState({});
  const [remarks, setRemarks] = useState({});
  const [noteTarget, setNoteTarget] = useState(null);
  const [noteText, setNoteText] = useState('');

  useEffect(() => {
    if (!classId && classes.length) setClassId(classes[0].id);
  }, [classId, classes]);

  const attendance = useQuery({
    queryKey: ['attendance', classId, date],
    queryFn: () =>
      api.get(
        `/attendance?classId=${encodeURIComponent(classId)}&date=${encodeURIComponent(date)}`
      ),
    enabled: Boolean(classId),
  });

  const rows = attendance.data?.records || [];

  useEffect(() => {
    if (!attendance.data) return;
    const nextStatuses = {};
    const nextRemarks = {};
    for (const record of attendance.data.records || []) {
      nextStatuses[record.student.id] = record.status || 'present';
      if (record.remark) nextRemarks[record.student.id] = record.remark;
    }
    setStatuses(nextStatuses);
    setRemarks(nextRemarks);
  }, [attendance.data]);

  const summary = useMemo(() => {
    const next = { present: 0, absent: 0, late: 0, excused: 0, total: rows.length, rate: 0 };
    for (const row of rows) {
      const status = statuses[row.student.id] || 'present';
      next[status] = (next[status] || 0) + 1;
    }
    next.rate = rows.length
      ? Math.round(((next.present + next.late) / rows.length) * 100)
      : 0;
    return next;
  }, [rows, statuses]);

  const isToday = date === isoDate();
  const classOptions = classes.map((klass) => ({
    value: klass.id,
    label: klass.name,
    description: plural(klass.studentCount || 0, 'student'),
  }));

  const refreshControl = (
    <RefreshControl
      refreshing={attendance.isRefetching}
      onRefresh={() => {
        attendance.refetch();
        queryClient.invalidateQueries({ queryKey: ['academics'] });
      }}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  function setAll(status) {
    const next = {};
    for (const row of rows) next[row.student.id] = status;
    setStatuses(next);
  }

  function openNote(student) {
    setNoteTarget(student);
    setNoteText(remarks[student.id] || '');
  }

  function saveNote() {
    if (!noteTarget) return;
    setRemarks((previous) => {
      const next = { ...previous };
      if (noteText.trim()) next[noteTarget.id] = noteText.trim();
      else delete next[noteTarget.id];
      return next;
    });
    setNoteTarget(null);
  }

  async function submit() {
    if (!rows.length) return;
    const records = rows.map((row) => ({
      studentId: row.student.id,
      status: statuses[row.student.id] || 'present',
      remark: remarks[row.student.id] || '',
    }));
    const result = await run(
      () => api.post('/attendance', { classId, date, records }),
      {
        success: 'Attendance saved.',
        invalidate: [['attendance'], ['overview'], ['student']],
      }
    );
    if (result) {
      attendance.refetch();
    }
  }

  return (
    <Screen refreshControl={refreshControl}>
      {embedded ? (
        <PageHeader
          eyebrow="Staff workspace"
          title="Attendance"
          description="Mark the register for any of your classes."
        />
      ) : (
        <StackHeader
          title="Attendance"
          subtitle="Mark the register — changes are saved per class and date."
        />
      )}

      {classesLoading ? <LoadingState label="Loading your classes…" /> : null}

      {!classesLoading && !classes.length ? (
        <Card>
          <EmptyState
            icon="school-outline"
            title="No classes available"
            description="Ask your school admin to assign you to a class or create classes under Academics."
          />
        </Card>
      ) : null}

      {classes.length ? (
        <>
          <Card style={styles.controls}>
            <SelectField
              label="Class"
              value={classId}
              options={classOptions}
              onChange={setClassId}
              style={{ marginBottom: 12 }}
            />

            <View style={styles.dateRow}>
              <Pressable
                onPress={() => setDate((current) => addDays(current, -1))}
                style={({ pressed }) => [styles.dateButton, pressed && styles.pressed]}
              >
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </Pressable>
              <View style={styles.dateCenter}>
                <Text style={styles.dateWeekday}>{longDate(date).split(',')[0]}</Text>
                <Text style={styles.dateValue}>{formatDate(date)}</Text>
                {isToday ? (
                  <Badge toneName="brand" style={{ marginTop: 3 }}>
                    Today
                  </Badge>
                ) : null}
              </View>
              <Pressable
                onPress={() => !isToday && setDate((current) => addDays(current, 1))}
                disabled={isToday}
                style={({ pressed }) => [
                  styles.dateButton,
                  isToday && styles.disabledButton,
                  pressed && !isToday && styles.pressed,
                ]}
              >
                <Ionicons name="chevron-forward" size={20} color={colors.text} />
              </Pressable>
            </View>

            {!isToday ? (
              <Button
                size="sm"
                variant="ghost"
                onPress={() => setDate(isoDate())}
                style={{ marginTop: 6 }}
              >
                Jump to today
              </Button>
            ) : null}
          </Card>

          {attendance.isLoading ? <LoadingState label="Loading the class register…" /> : null}
          {attendance.isError ? (
            <ErrorState
              message={getErrorMessage(attendance.error)}
              onRetry={attendance.refetch}
            />
          ) : null}

          {attendance.data ? (
            <>
              <View style={styles.summaryRow}>
                {STATUS_META.map((status) => (
                  <Card key={status.value} style={styles.summaryCard}>
                    <Text style={[styles.summaryValue, { color: statusColors[status.value] }]}>
                      {summary[status.value] || 0}
                    </Text>
                    <Text style={styles.summaryLabel}>{status.label}</Text>
                  </Card>
                ))}
              </View>

              <Card style={styles.progressCard}>
                <View style={styles.progressHeader}>
                  <View style={styles.flex}>
                    <Text style={styles.progressTitle}>{summary.rate}% present today</Text>
                    <Text style={styles.progressMeta}>
                      {summary.total} students · {attendance.data.class?.name || 'Class'} ·{' '}
                      {attendance.data.marked ? 'Saved register' : 'New register'}
                    </Text>
                  </View>
                  <Badge toneName={attendance.data.marked ? 'success' : 'warning'} dot>
                    {attendance.data.marked ? 'Saved' : 'Unsaved'}
                  </Badge>
                </View>
                <ProgressBar value={summary.rate} style={{ marginTop: 10 }} />
              </Card>

              <SectionHeader
                title="Register"
                subtitle="Tap a status for each student"
                action={
                  <Button size="sm" variant="soft" onPress={() => setAll('present')}>
                    All present
                  </Button>
                }
              />

              {!rows.length ? (
                <Card>
                  <EmptyState
                    icon="people-outline"
                    title="No active students"
                    description="This class has no active students to mark yet."
                  />
                </Card>
              ) : null}

              <View style={styles.list}>
                {rows.map((row) => {
                  const student = row.student;
                  const status = statuses[student.id] || 'present';
                  const remark = remarks[student.id];
                  return (
                    <Card key={student.id} style={styles.studentCard}>
                      <View style={styles.studentTop}>
                        <Avatar person={student} uri={student.photoUrl} size={38} />
                        <View style={styles.flex}>
                          <Text style={styles.studentName} numberOfLines={1}>
                            {[student.firstName, student.middleName, student.lastName]
                              .filter(Boolean)
                              .join(' ')}
                          </Text>
                          <Text style={styles.studentMeta}>
                            {student.admissionNo} · {status}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => openNote(student)}
                          hitSlop={8}
                          style={({ pressed }) => [
                            styles.noteButton,
                            remark && styles.noteButtonActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Ionicons
                            name={remark ? 'chatbubble-ellipses' : 'chatbubble-outline'}
                            size={16}
                            color={remark ? colors.brand700 : colors.muted}
                          />
                        </Pressable>
                      </View>

                      <View style={styles.statusRow}>
                        {STATUS_META.map((option) => {
                          const active = status === option.value;
                          return (
                            <Pressable
                              key={option.value}
                              onPress={() =>
                                setStatuses((previous) => ({
                                  ...previous,
                                  [student.id]: option.value,
                                }))
                              }
                              style={({ pressed }) => [
                                styles.statusButton,
                                active && {
                                  backgroundColor: statusColors[option.value],
                                  borderColor: statusColors[option.value],
                                },
                                pressed && styles.pressed,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.statusText,
                                  active && styles.statusTextActive,
                                  active && { color: activeStatusText },
                                ]}
                              >
                                {option.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      {remark ? (
                        <Text style={styles.remark}>
                          <Text style={styles.remarkLabel}>Note: </Text>
                          {remark}
                        </Text>
                      ) : null}
                    </Card>
                  );
                })}
              </View>

              {rows.length ? (
                <Button
                  size="lg"
                  loading={pending}
                  onPress={submit}
                  style={{ marginTop: 14 }}
                  icon={
                    <Ionicons name="checkmark-done" size={19} color={colors.white} />
                  }
                >
                  Save attendance · {summary.rate}% present
                </Button>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      <Sheet
        visible={Boolean(noteTarget)}
        onClose={() => setNoteTarget(null)}
        title="Attendance note"
        description={
          noteTarget
            ? `Add context for ${noteTarget.firstName} ${noteTarget.lastName}. It appears on reports.`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              onPress={() => setNoteTarget(null)}
              style={{ flex: 1 }}
            >
              Cancel
            </Button>
            <Button onPress={saveNote} style={{ flex: 1.4 }}>
              Save note
            </Button>
          </>
        }
      >
        <Input
          label="Note"
          value={noteText}
          onChangeText={setNoteText}
          placeholder="Optional note"
          multiline
        />
      </Sheet>
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  pressed: { opacity: 0.82 },
  controls: { padding: 14 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    padding: 8,
  },
  dateButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: { opacity: 0.35 },
  dateCenter: { alignItems: 'center' },
  dateWeekday: {
    fontFamily: fonts.bold,
    fontSize: 8.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.brand700,
  },
  dateValue: {
    marginTop: 1,
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 14,
    letterSpacing: -0.2,
    color: colors.text,
  },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 14 },
  summaryCard: {
    flex: 1,
    minWidth: 70,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  summaryValue: { fontFamily: fonts.display, fontWeight: '700', fontSize: 20, letterSpacing: -0.4 },
  summaryLabel: { marginTop: 1, fontFamily: fonts.semibold, fontSize: 8.5, color: colors.muted },
  progressCard: { marginTop: 9, padding: 13 },
  progressHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  progressMeta: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10, color: colors.muted },
  list: { gap: 8 },
  studentCard: { padding: 12 },
  studentTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  studentName: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },
  studentMeta: {
    marginTop: 1,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    color: colors.muted,
    textTransform: 'capitalize',
  },
  noteButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteButtonActive: { backgroundColor: colors.brand50, borderColor: colors.brand200 },
  statusRow: { flexDirection: 'row', gap: 5, marginTop: 10 },
  statusButton: {
    flex: 1,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: { fontFamily: fonts.semibold, fontSize: 9, color: colors.muted },
  statusTextActive: { color: colors.white, fontFamily: fonts.bold },
  remark: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.muted,
  },
  remarkLabel: { fontFamily: fonts.bold, color: colors.text },
}));
