import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useBootstrap, useMyClasses } from '../../lib/hooks';
import { useAction } from '../../lib/useAction';
import { useToast } from '../../context/ToastContext';
import { ClassReportActions } from '../../components/ReportActions';
import {
  Avatar,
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
  SelectField,
  StackHeader,
} from '../../components/UI';
import { gradeFor } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const gradeTones = {
  A1: 'success',
  B2: 'success',
  B3: 'success',
  C4: 'info',
  C5: 'info',
  C6: 'info',
  D7: 'warning',
  E8: 'warning',
  F9: 'danger',
};

function gradeTone(grade) {
  return gradeTones[grade] || 'neutral';
}

function num(value) {
  if (value === '' || value === null || value === undefined) return 0;
  return Number(value) || 0;
}

function ScoreField({ label, max, value, onChangeText, invalid }) {
  return (
    <View style={styles.scoreField}>
      <View style={styles.scoreLabelRow}>
        <Text style={styles.scoreLabel}>{label}</Text>
        <Text style={styles.scoreMax}>/{max}</Text>
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType="number-pad"
        placeholder="0"
        placeholderTextColor={colors.subtle}
        maxLength={3}
        style={[styles.scoreInput, invalid && styles.scoreInputInvalid]}
        selectTextOnFocus
      />
    </View>
  );
}

export default function ResultsScreen({ embedded = false }) {
  useTheme();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { classes } = useMyClasses();
  const bootstrap = useBootstrap();
  const { run, pending } = useAction();
  const { show } = useToast();

  const [classId, setClassId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [termId, setTermId] = useState('');
  const [scores, setScores] = useState({});

  useEffect(() => {
    if (!classId && classes.length) setClassId(classes[0].id);
  }, [classId, classes]);

  useEffect(() => {
    if (!termId && bootstrap.data?.current?.term?.id) {
      setTermId(bootstrap.data.current.term.id);
    }
  }, [termId, bootstrap.data]);

  const selectedClass = classes.find((klass) => String(klass.id) === String(classId));
  const offeredSubjects = selectedClass?.subjects || [];
  const allSubjects = bootstrap.data?.subjects || [];
  const subjectOptions = useMemo(
    () => (offeredSubjects.length ? offeredSubjects : allSubjects),
    [offeredSubjects, allSubjects]
  );

  useEffect(() => {
    if (!subjectId && subjectOptions.length) {
      setSubjectId(subjectOptions[0].id);
    }
  }, [subjectId, subjectOptions]);

  useEffect(() => {
    if (!subjectId) return;
    const exists = subjectOptions.some((subject) => String(subject.id) === String(subjectId));
    if (!exists && subjectOptions.length) setSubjectId(subjectOptions[0].id);
  }, [subjectId, subjectOptions]);

  const sheet = useQuery({
    queryKey: ['result-sheet', classId, subjectId, termId || 'current'],
    queryFn: () =>
      api.get(
        `/results/sheet?classId=${encodeURIComponent(classId)}&subjectId=${encodeURIComponent(
          subjectId
        )}${termId ? `&termId=${encodeURIComponent(termId)}` : ''}`
      ),
    enabled: Boolean(classId && subjectId),
  });

  useEffect(() => {
    if (!sheet.data) return;
    const next = {};
    for (const row of sheet.data.rows || []) {
      next[row.student.id] = {
        ca1: String(row.scores?.ca1 ?? 0),
        ca2: String(row.scores?.ca2 ?? 0),
        exam: String(row.scores?.exam ?? 0),
        remark: row.remark || '',
      };
    }
    setScores(next);
  }, [sheet.data]);

  const settings = sheet.data?.settings || {
    ca1Max: 20,
    ca2Max: 20,
    examMax: 60,
    gradingScale: [],
  };

  const rows = useMemo(() => {
    return (sheet.data?.rows || []).map((row) => {
      const entry = scores[row.student.id] || { ca1: '0', ca2: '0', exam: '0' };
      const ca1 = num(entry.ca1);
      const ca2 = num(entry.ca2);
      const exam = num(entry.exam);
      const total = Math.round((ca1 + ca2 + exam) * 100) / 100;
      return {
        ...row,
        entry,
        ca1,
        ca2,
        exam,
        total,
        grade: gradeFor(total, settings.gradingScale),
        invalid:
          ca1 > settings.ca1Max || ca2 > settings.ca2Max || exam > settings.examMax,
      };
    });
  }, [sheet.data, scores, settings]);
  const hasUnsavedChanges = useMemo(
    () =>
      rows.some(
        (row) =>
          Number(row.entry.ca1) !== Number(row.scores?.ca1 ?? 0) ||
          Number(row.entry.ca2) !== Number(row.scores?.ca2 ?? 0) ||
          Number(row.entry.exam) !== Number(row.scores?.exam ?? 0) ||
          String(row.entry.remark || '') !== String(row.remark || '')
      ),
    [rows]
  );

  const summary = useMemo(() => {
    const filled = rows.filter((row) => scores[row.student.id]);
    const average = filled.length
      ? Math.round(filled.reduce((sum, row) => sum + row.total, 0) / filled.length)
      : 0;
    return {
      average,
      complete: rows.filter((row) => row.entry.remark !== undefined).length,
      invalid: rows.filter((row) => row.invalid).length,
      published: rows.filter((row) => row.status === 'published').length,
    };
  }, [rows, scores]);

  const termOptions = useMemo(() => {
    const sessionMap = Object.fromEntries(
      (bootstrap.data?.sessions || []).map((session) => [String(session.id), session.name])
    );
    return (bootstrap.data?.terms || []).map((term) => ({
      value: term.id,
      label: [
        term.name,
        term.session?.name || sessionMap[String(term.session)] || '',
      ]
        .filter(Boolean)
        .join(' · '),
    }));
  }, [bootstrap.data]);

  const refreshControl = (
    <RefreshControl
      refreshing={sheet.isRefetching}
      onRefresh={sheet.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  function updateScore(studentId, field, value) {
    const clean = String(value).replace(/[^0-9]/g, '');
    setScores((previous) => ({
      ...previous,
      [studentId]: {
        ...(previous[studentId] || { ca1: '0', ca2: '0', exam: '0', remark: '' }),
        [field]: clean,
      },
    }));
  }

  function updateRemark(studentId, value) {
    setScores((previous) => ({
      ...previous,
      [studentId]: {
        ...(previous[studentId] || { ca1: '0', ca2: '0', exam: '0', remark: '' }),
        remark: value,
      },
    }));
  }

  async function save() {
    if (!rows.length) return;
    if (summary.invalid) {
      show('Some scores are above the allowed maximum. Check the highlighted fields.', 'error');
      return;
    }
    const records = rows.map((row) => ({
      studentId: row.student.id,
      ca1: num(row.entry.ca1),
      ca2: num(row.entry.ca2),
      exam: num(row.entry.exam),
      remark: row.entry.remark || '',
    }));
    const result = await run(
      () =>
        api.post('/results/save', {
          classId,
          subjectId,
          termId: termId || undefined,
          records,
        }),
      {
        success: 'Results saved as drafts.',
        invalidate: [['result-sheet'], ['report'], ['student'], ['overview']],
      }
    );
    if (result) sheet.refetch();
  }

  function confirmPublish(publish) {
    const title = publish ? 'Publish these results?' : 'Return results to draft?';
    const message = publish
      ? 'Published scores are marked final and included on report cards. You can unpublish later.'
      : 'These results will return to draft and stay off report cards until published again.';
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: publish ? 'Publish' : 'Unpublish',
        style: publish ? 'default' : 'destructive',
        onPress: async () => {
          const result = await run(
            () =>
              api.post(publish ? '/results/publish' : '/results/unpublish', {
                classId,
                subjectId,
                termId: termId || sheet.data?.term?.id,
              }),
            {
              success: publish ? 'Results published.' : 'Results returned to draft.',
              invalidate: [['result-sheet'], ['report'], ['student'], ['overview']],
              onSuccess: (response) => {
                if (publish && response?.missing) {
                  show(
                    `${response.missing} active student(s) have no score yet and were not published.`,
                    'info'
                  );
                }
              },
            }
          );
          if (result) sheet.refetch();
        },
      },
    ]);
  }

  const canEnter = Boolean(classId && subjectId);
  const publishedShare = rows.length ? Math.round((summary.published / rows.length) * 100) : 0;

  return (
    <Screen refreshControl={refreshControl}>
      {embedded ? (
        <PageHeader
          eyebrow="Staff workspace"
          title="Results"
          description="Enter CA and exam scores, then publish when the class is ready."
        />
      ) : (
        <StackHeader
          title="Results"
          subtitle="Enter scores subject by subject, then publish when ready."
        />
      )}

      <Card style={styles.selectors}>
        <SelectField
          label="Class"
          value={classId}
          options={classes.map((klass) => ({
            value: klass.id,
            label: klass.name,
            description: `${klass.studentCount || 0} students`,
          }))}
          onChange={(value) => {
            setClassId(value);
            setSubjectId('');
          }}
        />
        <SelectField
          label="Subject"
          value={subjectId}
          options={subjectOptions.map((subject) => ({
            value: subject.id,
            label: subject.name,
            description: subject.code,
          }))}
          onChange={setSubjectId}
          placeholder={
            subjectOptions.length ? 'Select a subject' : 'Create subjects under Academics first'
          }
          disabled={!subjectOptions.length}
        />
        <SelectField
          label="Term"
          value={termId}
          options={termOptions}
          onChange={setTermId}
          placeholder="Current term"
          style={{ marginBottom: 0 }}
        />
      </Card>

      {classId && termId ? (
        <Card style={{ marginTop: 12 }}>
          <Text style={{ fontFamily: fonts.bold, fontSize: 13, color: colors.text }}>
            Class reports
          </Text>
          <Text
            style={{
              marginTop: 6,
              fontFamily: fonts.regular,
              fontSize: 10,
              lineHeight: 15,
              color: colors.subtle,
            }}
          >
            Export one report per student after every subject result is saved. Teachers need an
            administrator to publish all results first.
          </Text>
          <ClassReportActions
            classId={classId}
            termId={sheet.data?.term?.id || termId}
            disabled={hasUnsavedChanges}
          />
          {hasUnsavedChanges ? (
            <Text
              style={{
                marginTop: 6,
                fontFamily: fonts.regular,
                fontSize: 10,
                color: colors.subtle,
              }}
            >
              Save your score changes before exporting reports.
            </Text>
          ) : null}
        </Card>
      ) : null}

      {!classes.length ? (
        <Card style={{ marginTop: 12 }}>
          <EmptyState
            icon="school-outline"
            title="No classes available"
            description="Ask your admin to assign you to a class or set up classes under Academics."
          />
        </Card>
      ) : null}

      {canEnter && sheet.isLoading ? <LoadingState label="Building the result sheet…" /> : null}
      {canEnter && sheet.isError ? (
        <ErrorState message={getErrorMessage(sheet.error)} onRetry={sheet.refetch} />
      ) : null}

      {sheet.data ? (
        <>
          <Card style={styles.overview}>
            <View style={styles.overviewHeader}>
              <View style={styles.flex}>
                <Text style={styles.overviewTitle}>
                  {sheet.data.subject?.name} · {sheet.data.class?.name}
                </Text>
                <Text style={styles.overviewMeta}>
                  {sheet.data.term?.name}
                  {typeof sheet.data.term?.session === 'string'
                    ? ` · ${sheet.data.term.session}`
                    : ''}{' '}
                  · CA1 {settings.ca1Max} + CA2 {settings.ca2Max} + Exam {settings.examMax}
                </Text>
              </View>
              <Badge toneName={summary.published ? 'success' : 'warning'} dot>
                {summary.published}/{rows.length} published
              </Badge>
            </View>
            <View style={styles.overviewStats}>
              <View style={styles.overviewStat}>
                <Text style={styles.overviewValue}>{rows.length}</Text>
                <Text style={styles.overviewLabel}>Students</Text>
              </View>
              <View style={styles.overviewDivider} />
              <View style={styles.overviewStat}>
                <Text style={styles.overviewValue}>{summary.average}%</Text>
                <Text style={styles.overviewLabel}>Average</Text>
              </View>
              <View style={styles.overviewDivider} />
              <View style={styles.overviewStat}>
                <Text style={styles.overviewValue}>{summary.invalid}</Text>
                <Text style={styles.overviewLabel}>Over max</Text>
              </View>
            </View>
            <ProgressBar
              value={publishedShare}
              color={summary.published === rows.length && rows.length ? colors.success : colors.brand500}
              style={{ marginTop: 11 }}
            />
          </Card>

          {isAdmin ? (
            <View style={styles.publishRow}>
              <Button
                size="sm"
                variant="secondary"
                onPress={() => confirmPublish(false)}
                disabled={!summary.published}
                style={{ flex: 1 }}
              >
                Unpublish
              </Button>
              <Button
                size="sm"
                onPress={() => confirmPublish(true)}
                disabled={!rows.length || pending}
                style={{ flex: 1.4 }}
                icon={<Ionicons name="send-outline" size={15} color={colors.white} />}
              >
                Publish results
              </Button>
            </View>
          ) : (
            <InfoBanner
              toneName="info"
              icon="eye-outline"
              style={{ marginTop: 10 }}
            >
              Your admin publishes results for official records. Save your drafts here first.
            </InfoBanner>
          )}

          {summary.invalid ? (
            <InfoBanner
              toneName="danger"
              icon="alert-circle"
              title="Check highlighted scores"
              style={{ marginTop: 10 }}
            >
              {summary.invalid} student{summary.invalid === 1 ? ' has a score' : 's have scores'} above
              the maximum for this term. Fix before saving.
            </InfoBanner>
          ) : null}

          {!rows.length ? (
            <Card style={{ marginTop: 10 }}>
              <EmptyState
                icon="people-outline"
                title="No active students"
                description="There are no active students in this class to score."
              />
            </Card>
          ) : null}

          <SectionHeader
            title="Score sheet"
            subtitle="Scores save as drafts until published"
            action={
              <Badge toneName={summary.published ? 'success' : 'warning'}>
                {summary.published ? 'Published' : 'Draft'}
              </Badge>
            }
          />

          <View style={styles.list}>
            {rows.map((row) => (
              <Card key={row.student.id} style={styles.studentCard}>
                <View style={styles.studentTop}>
                  <Avatar person={row.student} size={34} />
                  <View style={styles.flex}>
                    <Text style={styles.studentName} numberOfLines={1}>
                      {[row.student.firstName, row.student.middleName, row.student.lastName]
                        .filter(Boolean)
                        .join(' ')}
                    </Text>
                    <Text style={styles.studentMeta}>
                      {row.student.admissionNo}
                      {row.status === 'published' ? ' · Published' : ' · Draft'}
                    </Text>
                  </View>
                  <View style={styles.totalBlock}>
                    <Text
                      style={[
                        styles.totalValue,
                        row.invalid && { color: colors.danger },
                      ]}
                    >
                      {row.total}
                      <Text style={styles.totalMax}>/100</Text>
                    </Text>
                    <Badge toneName={gradeTone(row.grade)}>{row.grade || '—'}</Badge>
                  </View>
                </View>

                <View style={styles.scoreRow}>
                  <ScoreField
                    label="CA1"
                    max={settings.ca1Max}
                    value={row.entry.ca1}
                    onChangeText={(value) => updateScore(row.student.id, 'ca1', value)}
                    invalid={row.ca1 > settings.ca1Max}
                  />
                  <ScoreField
                    label="CA2"
                    max={settings.ca2Max}
                    value={row.entry.ca2}
                    onChangeText={(value) => updateScore(row.student.id, 'ca2', value)}
                    invalid={row.ca2 > settings.ca2Max}
                  />
                  <ScoreField
                    label="Exam"
                    max={settings.examMax}
                    value={row.entry.exam}
                    onChangeText={(value) => updateScore(row.student.id, 'exam', value)}
                    invalid={row.exam > settings.examMax}
                  />
                </View>

                <TextInput
                  value={row.entry.remark}
                  onChangeText={(value) => updateRemark(row.student.id, value)}
                  placeholder="Teacher remark (optional)"
                  placeholderTextColor={colors.subtle}
                  style={styles.remarkInput}
                  maxLength={240}
                />
              </Card>
            ))}
          </View>

          {rows.length ? (
            <Button
              size="lg"
              loading={pending}
              onPress={save}
              disabled={summary.invalid > 0}
              style={{ marginTop: 14 }}
              icon={<Ionicons name="save-outline" size={18} color={colors.white} />}
            >
              Save drafts · {rows.length} students
            </Button>
          ) : null}
        </>
      ) : null}

      {!canEnter && classes.length ? (
        <Card style={{ marginTop: 12 }}>
          <EmptyState
            icon="document-text-outline"
            title="Choose a class and subject"
            description="Select the class, subject and term above to open the score sheet."
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  selectors: { padding: 14 },
  overview: { marginTop: 12, padding: 14 },
  overviewHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  overviewTitle: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
  overviewMeta: { marginTop: 3, fontFamily: fonts.regular, fontSize: 10, lineHeight: 15, color: colors.muted },
  overviewStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  overviewStat: { flex: 1, alignItems: 'center' },
  overviewDivider: { width: 1, height: 26, backgroundColor: colors.border },
  overviewValue: { fontFamily: fonts.display, fontWeight: '700', fontSize: 17, letterSpacing: -0.3, color: colors.text },
  overviewLabel: { marginTop: 1, fontFamily: fonts.semibold, fontSize: 8.5, color: colors.muted },
  publishRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  list: { gap: 8 },
  studentCard: { padding: 12 },
  studentTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  studentName: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },
  studentMeta: { marginTop: 1, fontFamily: fonts.regular, fontSize: 9, color: colors.muted },
  totalBlock: { alignItems: 'flex-end', gap: 3 },
  totalValue: { fontFamily: fonts.display, fontWeight: '700', fontSize: 15, color: colors.text },
  totalMax: { fontFamily: fonts.medium, fontSize: 9, color: colors.subtle },
  scoreRow: { flexDirection: 'row', gap: 7, marginTop: 10 },
  scoreField: { flex: 1 },
  scoreLabelRow: { flexDirection: 'row', alignItems: 'baseline', gap: 2, marginBottom: 4 },
  scoreLabel: {
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  scoreMax: { fontFamily: fonts.regular, fontSize: 8, color: colors.subtle },
  scoreInput: {
    height: 38,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.bg,
    textAlign: 'center',
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.text,
    paddingVertical: 0,
  },
  scoreInputInvalid: { borderColor: colors.danger, color: colors.danger },
  remarkInput: {
    marginTop: 8,
    height: 34,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 10,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: colors.text,
    paddingVertical: 0,
  },
}));
