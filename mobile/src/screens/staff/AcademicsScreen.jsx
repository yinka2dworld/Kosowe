import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api, getErrorMessage } from '../../lib/api';
import { useBootstrap } from '../../lib/hooks';
import { useAction } from '../../lib/useAction';
import {
  Badge,
  Button,
  Card,
  Divider,
  EmptyState,
  ErrorState,
  InfoBanner,
  Input,
  LoadingState,
  MultiSelectField,
  PageHeader,
  ProgressBar,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  Sheet,
  StackHeader,
  ToggleRow,
} from '../../components/UI';
import { formatDate, isoDate, plural, statusLabel } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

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

const emptyClass = {
  name: '',
  level: '',
  arm: '',
  capacity: '40',
  order: '0',
  formTeacher: '',
  subjectIds: [],
};

function SessionSheet({ visible, onClose }) {
  const { run, pending } = useAction();
  const [form, setForm] = useState(defaultSession);

  useEffect(() => {
    if (visible) setForm(defaultSession());
  }, [visible]);

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function submit() {
    if (!form.name.trim() || !form.startDate || !form.endDate) return;
    const result = await run(
      () =>
        api.post('/academics/sessions', {
          name: form.name.trim(),
          startDate: form.startDate,
          endDate: form.endDate,
        }),
      {
        success: 'Session created. Kosowe added its three terms.',
        invalidate: [['academics'], ['overview']],
      }
    );
    if (result) onClose();
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="New academic session"
      description="Kosowe splits the session into First, Second and Third Term automatically."
      footer={
        <>
          <Button variant="secondary" onPress={onClose} disabled={pending} style={{ flex: 1 }}>
            Cancel
          </Button>
          <Button onPress={submit} loading={pending} style={{ flex: 1.4 }}>
            Create session
          </Button>
        </>
      }
    >
      <Input
        label="Session name *"
        value={form.name}
        onChangeText={update('name')}
        placeholder="Enter session name"
      />
      <View style={styles.row}>
        <Input
          label="Start date *"
          value={form.startDate}
          onChangeText={update('startDate')}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          style={styles.rowField}
        />
        <Input
          label="End date *"
          value={form.endDate}
          onChangeText={update('endDate')}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          style={styles.rowField}
        />
      </View>
      <InfoBanner toneName="brand" icon="calendar-outline">
        The first session you create becomes current automatically. You can switch the active term
        at any time from the calendar tab.
      </InfoBanner>
    </Sheet>
  );
}

function ClassSheet({ visible, onClose, klass, staff = [], subjects = [] }) {
  const { run, pending } = useAction();
  const editing = Boolean(klass?.id);
  const [form, setForm] = useState(emptyClass);

  useEffect(() => {
    if (!visible) return;
    setForm(
      klass
        ? {
            name: klass.name || '',
            level: klass.level || '',
            arm: klass.arm || '',
            capacity: String(klass.capacity || 40),
            order: String(klass.order || 0),
            formTeacher:
              klass.formTeacher?.id || klass.formTeacher?._id || klass.formTeacher || '',
            subjectIds: (klass.subjects || []).map((subject) =>
              String(subject.id || subject._id || subject)
            ),
          }
        : { ...emptyClass }
    );
  }, [visible, klass]);

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function submit() {
    if (!form.name.trim()) return;
    const payload = {
      name: form.name.trim(),
      level: form.level,
      arm: form.arm.trim(),
      capacity: Number(form.capacity) || 40,
      order: Number(form.order) || 0,
      formTeacher: form.formTeacher || '',
      subjectIds: form.subjectIds,
    };
    const result = await run(
      () =>
        editing
          ? api.patch(`/academics/classes/${klass.id}`, payload)
          : api.post('/academics/classes', payload),
      {
        success: editing ? 'Class updated.' : 'Class created.',
        invalidate: [['academics'], ['overview'], ['staff']],
      }
    );
    if (result) onClose();
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Edit class' : 'Create a class'}
      description="Class arms such as Primary 4A and 4B should be separate classes."
      footer={
        <>
          <Button variant="secondary" onPress={onClose} disabled={pending} style={{ flex: 1 }}>
            Cancel
          </Button>
          <Button onPress={submit} loading={pending} style={{ flex: 1.4 }}>
            {editing ? 'Save changes' : 'Create class'}
          </Button>
        </>
      }
    >
      <Input
        label="Class name *"
        value={form.name}
        onChangeText={update('name')}
        placeholder="Enter class name"
        autoCapitalize="words"
      />
      <SelectField
        label="Level"
        value={form.level}
        options={CLASS_LEVELS.map((level) => ({ value: level, label: level }))}
        onChange={update('level')}
        placeholder="Select level"
      />
      <View style={styles.row}>
        <Input
          label="Arm"
          value={form.arm}
          onChangeText={update('arm')}
          placeholder="Enter class arm"
          style={styles.rowField}
        />
        <Input
          label="Capacity"
          value={form.capacity}
          onChangeText={update('capacity')}
          keyboardType="number-pad"
          style={styles.rowField}
        />
      </View>
      <SelectField
        label="Form teacher"
        value={form.formTeacher}
        options={[
          { value: '', label: 'Not assigned' },
          ...staff
            .filter((member) => member.status === 'active')
            .map((member) => ({
              value: member.id,
              label:
                [member.user?.firstName, member.user?.lastName].filter(Boolean).join(' ') ||
                member.staffNo,
              description: member.staffNo,
            })),
        ]}
        onChange={update('formTeacher')}
      />
      <Input
        label="Display order"
        value={form.order}
        onChangeText={update('order')}
        keyboardType="number-pad"
        hint="Lower numbers appear first in class lists."
      />
      <MultiSelectField
        label="Subjects offered"
        values={form.subjectIds}
        options={subjects.map((subject) => ({
          value: subject.id,
          label: subject.name,
          description: subject.code,
        }))}
        onChange={update('subjectIds')}
        placeholder="Select subjects"
        style={{ marginBottom: 4 }}
      />
    </Sheet>
  );
}

function SubjectSheet({ visible, onClose, subject }) {
  const { run, pending } = useAction();
  const editing = Boolean(subject?.id);
  const [form, setForm] = useState({ name: '', code: '', isActive: true });

  useEffect(() => {
    if (!visible) return;
    setForm(
      subject
        ? {
            name: subject.name || '',
            code: subject.code || '',
            isActive: subject.isActive !== false,
          }
        : { name: '', code: '', isActive: true }
    );
  }, [visible, subject]);

  async function submit() {
    if (!form.name.trim() || !form.code.trim()) return;
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      isActive: form.isActive,
    };
    const result = await run(
      () =>
        editing
          ? api.patch(`/academics/subjects/${subject.id}`, payload)
          : api.post('/academics/subjects', payload),
      {
        success: editing ? 'Subject updated.' : 'Subject created.',
        invalidate: [['academics'], ['staff']],
      }
    );
    if (result) onClose();
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Edit subject' : 'Create a subject'}
      description="Subjects power class assignments, result sheets and report cards."
      footer={
        <>
          <Button variant="secondary" onPress={onClose} disabled={pending} style={{ flex: 1 }}>
            Cancel
          </Button>
          <Button onPress={submit} loading={pending} style={{ flex: 1.4 }}>
            {editing ? 'Save changes' : 'Create subject'}
          </Button>
        </>
      }
    >
      <Input
        label="Subject name *"
        value={form.name}
        onChangeText={(name) => setForm((previous) => ({ ...previous, name }))}
        placeholder="Enter subject name"
        autoCapitalize="words"
      />
      <Input
        label="Subject code *"
        value={form.code}
        onChangeText={(code) => setForm((previous) => ({ ...previous, code }))}
        placeholder="Enter subject code"
        autoCapitalize="characters"
        maxLength={12}
      />
      <ToggleRow
        label="Active"
        description="Active subjects are available for result entry and class assignments."
        value={form.isActive}
        onValueChange={(isActive) => setForm((previous) => ({ ...previous, isActive }))}
      />
    </Sheet>
  );
}

export default function AcademicsScreen({ embedded = false }) {
  useTheme();
  const bootstrap = useBootstrap();
  const { run } = useAction();
  const [tab, setTab] = useState('calendar');
  const [sessionOpen, setSessionOpen] = useState(false);
  const [classTarget, setClassTarget] = useState(null);
  const [classOpen, setClassOpen] = useState(false);
  const [subjectTarget, setSubjectTarget] = useState(null);
  const [subjectOpen, setSubjectOpen] = useState(false);

  const staff = useQuery({
    queryKey: ['staff', 'academics'],
    queryFn: () => api.get('/staff?limit=100&status=active'),
  });

  const sessions = bootstrap.data?.sessions || [];
  const terms = bootstrap.data?.terms || [];
  const classes = bootstrap.data?.classes || [];
  const subjects = bootstrap.data?.subjects || [];
  const current = bootstrap.data?.current || {};

  const sessionName = useMemo(() => {
    const map = {};
    for (const session of sessions) map[String(session.id)] = session.name;
    return map;
  }, [sessions]);

  const termsBySession = useMemo(() => {
    const map = {};
    for (const term of terms) {
      const key = String(term.session?.id || term.session);
      if (!map[key]) map[key] = [];
      map[key].push(term);
    }
    return map;
  }, [terms]);

  const refreshControl = (
    <RefreshControl
      refreshing={bootstrap.isRefetching}
      onRefresh={bootstrap.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  function invalidateAll() {
    return [['academics'], ['overview'], ['staff'], ['students']];
  }

  async function setCurrentSession(session) {
    await run(() => api.post(`/academics/sessions/${session.id}/set-current`), {
      success: `${session.name} is now the current session.`,
      invalidate: invalidateAll(),
    });
  }

  async function setCurrentTerm(term) {
    await run(() => api.post(`/academics/terms/${term.id}/set-current`), {
      success: `${term.name} is now the current term.`,
      invalidate: invalidateAll(),
    });
  }

  function confirmDelete(type, item) {
    const labels = {
      session: 'Delete this academic session?',
      class: 'Delete this class?',
      subject: 'Delete this subject?',
    };
    const endpoints = {
      session: `/academics/sessions/${item.id}`,
      class: `/academics/classes/${item.id}`,
      subject: `/academics/subjects/${item.id}`,
    };
    Alert.alert(
      labels[type],
      type === 'session'
        ? 'Its terms and any linked setup will be removed. Sessions with academic records cannot be deleted.'
        : type === 'class'
          ? 'Classes with students or historical records cannot be deleted.'
          : 'Subjects used by classes or results cannot be deleted. Deactivate them instead.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            run(() => api.delete(endpoints[type]), {
              success: `${type === 'class' ? 'Class' : statusLabel(type)} deleted.`,
              invalidate: invalidateAll(),
            }),
        },
      ]
    );
  }

  return (
    <Screen refreshControl={refreshControl}>
      {embedded ? (
        <PageHeader
          eyebrow="School setup"
          title="Academics"
          description="Sessions, terms, classes and subjects — the foundation for everything else."
        />
      ) : (
        <StackHeader
          title="Academics"
          subtitle="Sessions, terms, classes and subjects."
        />
      )}

      <Segmented
        options={[
          { value: 'calendar', label: 'Calendar' },
          { value: 'classes', label: `Classes (${classes.length})` },
          { value: 'subjects', label: `Subjects (${subjects.length})` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {bootstrap.isLoading ? <LoadingState label="Loading academic setup…" /> : null}
      {bootstrap.isError ? (
        <ErrorState message={getErrorMessage(bootstrap.error)} onRetry={bootstrap.refetch} />
      ) : null}

      {tab === 'calendar' && bootstrap.data ? (
        <>
          <InfoBanner
            toneName="brand"
            icon="calendar"
            title={`Current: ${current.term?.name || 'No term set'}`}
            style={{ marginTop: 14 }}
          >
            {current.session?.name
              ? `${current.session.name} · attendance, results and fees are tied to the active term.`
              : 'Create an academic session to unlock attendance, results and fees.'}
          </InfoBanner>

          <SectionHeader
            title="Academic sessions"
            subtitle="Kosowe creates three terms for every session"
            action={
              <Button size="sm" variant="soft" onPress={() => setSessionOpen(true)}>
                New session
              </Button>
            }
          />

          {!sessions.length ? (
            <Card>
              <EmptyState
                icon="calendar-outline"
                title="No academic session yet"
                description="Create your first session and Kosowe will split it into three terms automatically."
                action={
                  <Button size="sm" onPress={() => setSessionOpen(true)}>
                    Create session
                  </Button>
                }
              />
            </Card>
          ) : null}

          {sessions.map((session) => {
            const sessionTerms = termsBySession[String(session.id)] || [];
            return (
              <Card key={session.id} style={styles.sessionCard}>
                <View style={styles.sessionHeader}>
                  <View style={styles.flex}>
                    <View style={styles.titleRow}>
                      <Text style={styles.sessionName}>{session.name}</Text>
                      {session.isCurrent ? (
                        <Badge toneName="success" dot>
                          Current
                        </Badge>
                      ) : null}
                    </View>
                    <Text style={styles.sessionDates}>
                      {formatDate(session.startDate)} — {formatDate(session.endDate)}
                    </Text>
                  </View>
                </View>

                {!session.isCurrent ? (
                  <View style={styles.inlineActions}>
                    <Button
                      size="sm"
                      variant="secondary"
                      onPress={() => setCurrentSession(session)}
                      style={styles.inlineButton}
                    >
                      Set current
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onPress={() => confirmDelete('session', session)}
                      textStyle={{ color: colors.danger }}
                      style={styles.inlineButton}
                    >
                      Delete
                    </Button>
                  </View>
                ) : null}

                <View style={styles.termList}>
                  {sessionTerms.map((term, index) => (
                    <View
                      key={term.id}
                      style={[styles.termRow, index > 0 && styles.termBorder]}
                    >
                      <View
                        style={[
                          styles.termDot,
                          {
                            backgroundColor: term.isCurrent
                              ? colors.success
                              : colors.borderStrong,
                          },
                        ]}
                      />
                      <View style={styles.flex}>
                        <View style={styles.titleRow}>
                          <Text style={styles.termName}>{term.name}</Text>
                          {term.isCurrent ? (
                            <Badge toneName="success">Active term</Badge>
                          ) : null}
                        </View>
                        <Text style={styles.termDates}>
                          {formatDate(term.startDate)} — {formatDate(term.endDate)}
                        </Text>
                      </View>
                      {!term.isCurrent ? (
                        <Text
                          style={styles.link}
                          onPress={() => setCurrentTerm(term)}
                        >
                          Activate
                        </Text>
                      ) : null}
                    </View>
                  ))}
                  {!sessionTerms.length ? (
                    <Text style={styles.emptyTerms}>No terms were created for this session.</Text>
                  ) : null}
                </View>
              </Card>
            );
          })}

          <InfoBanner
            toneName="info"
            icon="information-circle"
            style={{ marginTop: 6 }}
          >
            Switching the active term changes where new attendance, results and invoices are saved.
            Historical records stay safe and can still be viewed by selecting the old term elsewhere.
          </InfoBanner>
        </>
      ) : null}

      {tab === 'classes' && bootstrap.data ? (
        <>
          <SectionHeader
            title="Classes"
            subtitle={`${classes.length} ${classes.length === 1 ? 'class' : 'classes'} in this school`}
            action={
              <Button
                size="sm"
                variant="soft"
                onPress={() => {
                  setClassTarget(null);
                  setClassOpen(true);
                }}
              >
                Add class
              </Button>
            }
          />

          {!classes.length ? (
            <Card>
              <EmptyState
                icon="school-outline"
                title="No classes yet"
                description="Create a class before admitting students."
                action={
                  <Button
                    size="sm"
                    onPress={() => {
                      setClassTarget(null);
                      setClassOpen(true);
                    }}
                  >
                    Create class
                  </Button>
                }
              />
            </Card>
          ) : null}

          {classes.map((klass) => {
            const formTeacher = [
              klass.formTeacher?.user?.firstName,
              klass.formTeacher?.user?.lastName,
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <Card key={klass.id} style={styles.classCard}>
                <View style={styles.classHeader}>
                  <View style={styles.classMark}>
                    <Text style={styles.classMarkText}>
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
                      {[klass.level, klass.arm ? `Arm ${klass.arm}` : '']
                        .filter(Boolean)
                        .join(' · ') || 'No level set'}
                    </Text>
                  </View>
                  <Badge toneName="brand">
                    {klass.studentCount || 0}/{klass.capacity || 40}
                  </Badge>
                </View>

                <View style={styles.classInfo}>
                  <View style={styles.infoItem}>
                    <Text style={styles.infoLabel}>Form teacher</Text>
                    <Text style={styles.infoValue}>
                      {formTeacher || klass.formTeacher?.staffNo || 'Not assigned'}
                    </Text>
                  </View>
                  <View style={styles.infoItem}>
                    <Text style={styles.infoLabel}>Subjects</Text>
                    <Text style={styles.infoValue}>
                      {(klass.subjects || []).length
                        ? klass.subjects.map((subject) => subject.name).join(', ')
                        : 'None assigned'}
                    </Text>
                  </View>
                </View>

                <ProgressBar
                  value={Math.min(
                    100,
                    ((klass.studentCount || 0) / (klass.capacity || 40)) * 100
                  )}
                  style={{ marginTop: 10 }}
                />

                <View style={styles.inlineActions}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => {
                      setClassTarget(klass);
                      setClassOpen(true);
                    }}
                    style={styles.inlineButton}
                  >
                    Edit class
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() => confirmDelete('class', klass)}
                    textStyle={{ color: colors.danger }}
                    style={styles.inlineButton}
                  >
                    Delete
                  </Button>
                </View>
              </Card>
            );
          })}
        </>
      ) : null}

      {tab === 'subjects' && bootstrap.data ? (
        <>
          <SectionHeader
            title="Subjects"
            subtitle="Used in class assignments, result sheets and report cards"
            action={
              <Button
                size="sm"
                variant="soft"
                onPress={() => {
                  setSubjectTarget(null);
                  setSubjectOpen(true);
                }}
              >
                Add subject
              </Button>
            }
          />

          {!subjects.length ? (
            <Card>
              <EmptyState
                icon="book-outline"
                title="No subjects yet"
                description="Add the subjects your school teaches so results can be recorded."
                action={
                  <Button
                    size="sm"
                    onPress={() => {
                      setSubjectTarget(null);
                      setSubjectOpen(true);
                    }}
                  >
                    Create subject
                  </Button>
                }
              />
            </Card>
          ) : null}

          {subjects.map((subject) => (
            <Card key={subject.id} style={styles.subjectCard} padded={false}>
              <View style={styles.subjectRow}>
                <View style={styles.subjectIcon}>
                  <Ionicons name="book-outline" size={18} color={colors.brand700} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.subjectName}>{subject.name}</Text>
                  <Text style={styles.subjectCode}>{subject.code}</Text>
                </View>
                <Badge toneName={subject.isActive === false ? 'neutral' : 'success'} dot>
                  {subject.isActive === false ? 'Inactive' : 'Active'}
                </Badge>
              </View>
              <Divider style={{ marginVertical: 0 }} />
              <View style={styles.subjectActions}>
                <Text
                  style={styles.link}
                  onPress={() => {
                    setSubjectTarget(subject);
                    setSubjectOpen(true);
                  }}
                >
                  Edit
                </Text>
                <Text
                  style={[styles.link, { color: colors.danger }]}
                  onPress={() => confirmDelete('subject', subject)}
                >
                  Delete
                </Text>
              </View>
            </Card>
          ))}
        </>
      ) : null}

      <SessionSheet visible={sessionOpen} onClose={() => setSessionOpen(false)} />
      <ClassSheet
        visible={classOpen}
        onClose={() => setClassOpen(false)}
        klass={classTarget}
        staff={staff.data?.items || []}
        subjects={subjects}
      />
      <SubjectSheet
        visible={subjectOpen}
        onClose={() => setSubjectOpen(false)}
        subject={subjectTarget}
      />
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10 },
  rowField: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  link: { fontFamily: fonts.bold, fontSize: 11, color: colors.brand700 },
  sessionCard: { marginBottom: 9, padding: 0, overflow: 'hidden' },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    backgroundColor: colors.chalk,
  },
  sessionName: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 15,
    color: colors.white,
    letterSpacing: -0.2,
  },
  sessionDates: {
    marginTop: 3,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: 'rgba(216,239,226,0.6)',
  },
  inlineActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  inlineButton: { flex: 1 },
  termList: { paddingHorizontal: 14 },
  termRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 11,
  },
  termBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  termDot: { width: 8, height: 8, borderRadius: 4 },
  termName: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  termDates: { marginTop: 2, fontFamily: fonts.regular, fontSize: 9.5, color: colors.muted },
  emptyTerms: { paddingVertical: 14, fontFamily: fonts.regular, fontSize: 11, color: colors.subtle },
  classCard: { marginBottom: 9, padding: 13 },
  classHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  classMark: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.chalkLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  classMarkText: { fontFamily: fonts.display, fontWeight: '700', fontSize: 12, color: colors.white },
  className: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  classMeta: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10.5, color: colors.muted },
  classInfo: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 11,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  infoItem: { flex: 1 },
  infoLabel: {
    fontFamily: fonts.bold,
    fontSize: 8.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  infoValue: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    color: colors.text,
  },
  subjectCard: { marginBottom: 8, borderRadius: radius.md },
  subjectRow: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 13 },
  subjectIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.brand50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectName: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  subjectCode: {
    marginTop: 1,
    fontFamily: fonts.semibold,
    fontSize: 9.5,
    letterSpacing: 0.5,
    color: colors.subtle,
  },
  subjectActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 22,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
}));
