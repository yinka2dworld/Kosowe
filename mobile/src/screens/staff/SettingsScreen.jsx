import { useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../lib/useAction';
import { useToast } from '../../context/ToastContext';
import {
  Button,
  Card,
  ErrorState,
  Input,
  KeyValue,
  LoadingState,
  Screen,
  SectionHeader,
  Segmented,
  SelectField,
  StackHeader,
} from '../../components/UI';
import { termLabel } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const schoolTypes = [
  { value: 'nursery', label: 'Nursery' },
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'combined', label: 'Combined (all levels)' },
];

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

function scaleRow(row = {}) {
  return {
    grade: row.grade || '',
    min: String(row.min ?? ''),
    max: String(row.max ?? ''),
    remark: row.remark || '',
  };
}

export default function SettingsScreen() {
  useTheme();
  const { setSchool, refreshMe } = useAuth();
  const { run, pending } = useAction();
  const { show } = useToast();
  const [tab, setTab] = useState('school');

  const schoolQuery = useQuery({
    queryKey: ['school'],
    queryFn: () => api.get('/school'),
  });

  const [profile, setProfile] = useState({
    name: '',
    type: 'combined',
    email: '',
    phone: '',
    address: '',
    motto: '',
    logoUrl: '',
  });
  const [grading, setGrading] = useState({
    ca1Max: '20',
    ca2Max: '20',
    examMax: '60',
    gradingScale: [],
    attendanceDays: [1, 2, 3, 4, 5],
  });
  useEffect(() => {
    if (!schoolQuery.data?.school) return;
    const school = schoolQuery.data.school;
    setProfile({
      name: school.name || '',
      type: school.type || 'combined',
      email: school.email || '',
      phone: school.phone || '',
      address: school.address || '',
      motto: school.motto || '',
      logoUrl: school.logoUrl || '',
    });
    setGrading({
      ca1Max: String(school.settings?.ca1Max ?? 20),
      ca2Max: String(school.settings?.ca2Max ?? 20),
      examMax: String(school.settings?.examMax ?? 60),
      gradingScale: (school.settings?.gradingScale || []).map(scaleRow),
      attendanceDays: school.settings?.attendanceDays || [1, 2, 3, 4, 5],
    });
  }, [schoolQuery.data]);

  const refreshControl = (
    <RefreshControl
      refreshing={schoolQuery.isRefetching}
      onRefresh={schoolQuery.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  function updateProfile(key) {
    return (value) => setProfile((previous) => ({ ...previous, [key]: value }));
  }

  async function saveProfile() {
    if (profile.name.trim().length < 2) {
      show('Enter the school name.', 'error');
      return;
    }
    const result = await run(
      () =>
        api.patch('/school', {
          name: profile.name.trim(),
          type: profile.type,
          email: profile.email.trim(),
          phone: profile.phone.trim(),
          address: profile.address.trim(),
          motto: profile.motto.trim(),
          logoUrl: profile.logoUrl.trim(),
        }),
      { success: 'School profile updated.' }
    );
    if (result?.school) {
      setSchool(result.school);
      schoolQuery.refetch();
      refreshMe().catch(() => {});
    }
  }

  function updateScale(index, field) {
    return (value) =>
      setGrading((previous) => ({
        ...previous,
        gradingScale: previous.gradingScale.map((row, rowIndex) =>
          rowIndex === index ? { ...row, [field]: value } : row
        ),
      }));
  }

  function addScaleRow() {
    setGrading((previous) => ({
      ...previous,
      gradingScale: [...previous.gradingScale, scaleRow()],
    }));
  }

  function removeScaleRow(index) {
    setGrading((previous) => ({
      ...previous,
      gradingScale: previous.gradingScale.filter((_, rowIndex) => rowIndex !== index),
    }));
  }

  function toggleDay(day) {
    setGrading((previous) => {
      const active = previous.attendanceDays.includes(day);
      return {
        ...previous,
        attendanceDays: active
          ? previous.attendanceDays.filter((value) => value !== day)
          : [...previous.attendanceDays, day].sort((a, b) => a - b),
      };
    });
  }

  async function saveGrading() {
    const ca1 = Number(grading.ca1Max);
    const ca2 = Number(grading.ca2Max);
    const exam = Number(grading.examMax);
    if (ca1 + ca2 + exam !== 100) {
      show('CA1, CA2 and Exam maximum scores must add up to 100.', 'error');
      return;
    }
    const scale = grading.gradingScale.map((row) => ({
      grade: row.grade.trim().toUpperCase(),
      min: Number(row.min),
      max: Number(row.max),
      remark: row.remark.trim(),
    }));
    if (scale.some((row) => !row.grade || Number.isNaN(row.min) || Number.isNaN(row.max))) {
      show('Complete every grading row before saving.', 'error');
      return;
    }
    if (scale.some((row) => row.min > row.max)) {
      show('A grading row has a minimum greater than its maximum.', 'error');
      return;
    }
    if (!grading.attendanceDays.length) {
      show('Choose at least one school day.', 'error');
      return;
    }

    const result = await run(
      () =>
        api.patch('/school', {
          settings: {
            ca1Max: ca1,
            ca2Max: ca2,
            examMax: exam,
            gradingScale: scale,
            attendanceDays: grading.attendanceDays,
          },
        }),
      { success: 'Grading and attendance settings saved.' }
    );
    if (result?.school) {
      setSchool(result.school);
      schoolQuery.refetch();
    }
  }

  const school = schoolQuery.data?.school;
  const current = schoolQuery.data?.current;

  return (
    <Screen refreshControl={refreshControl}>
      <StackHeader
        title="Settings"
        subtitle="School profile, grading rules and calendar."
      />

      <Segmented
        options={[
          { value: 'school', label: 'School' },
          { value: 'grading', label: 'Grading' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {schoolQuery.isLoading ? <LoadingState label="Loading school settings…" /> : null}
      {schoolQuery.isError ? (
        <ErrorState
          message={getErrorMessage(schoolQuery.error)}
          onRetry={schoolQuery.refetch}
        />
      ) : null}

      {school && tab === 'school' ? (
        <>
          <SectionHeader title="School profile" subtitle="Shown on report cards and receipts" />
          <Card>
            <Input
              label="School name *"
              value={profile.name}
              onChangeText={updateProfile('name')}
              placeholder="Enter school name"
              autoCapitalize="words"
            />
            <SelectField
              label="School type"
              value={profile.type}
              options={schoolTypes}
              onChange={updateProfile('type')}
            />
            <Input
              label="School email"
              value={profile.email}
              onChangeText={updateProfile('email')}
              placeholder="Enter school email"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Input
              label="Phone"
              value={profile.phone}
              onChangeText={updateProfile('phone')}
              placeholder="Enter phone number"
              keyboardType="phone-pad"
            />
            <Input
              label="Address"
              value={profile.address}
              onChangeText={updateProfile('address')}
              placeholder="Street, city, state"
              multiline
            />
            <Input
              label="Motto"
              value={profile.motto}
              onChangeText={updateProfile('motto')}
              placeholder="Knowledge · Character · Service"
            />
            <Input
              label="Logo URL"
              value={profile.logoUrl}
              onChangeText={updateProfile('logoUrl')}
              placeholder="https://…"
              autoCapitalize="none"
              autoCorrect={false}
              hint="Used on report cards and printed documents. Optional."
              style={{ marginBottom: 4 }}
            />
          </Card>

          <Button
            loading={pending}
            onPress={saveProfile}
            style={{ marginTop: 14 }}
            icon={<Ionicons name="save-outline" size={17} color={colors.white} />}
          >
            Save school profile
          </Button>

          <SectionHeader title="School calendar" />
          <Card>
            <KeyValue label="Current session" value={current?.session?.name} />
            <KeyValue label="Current term" value={termLabel(current?.term)} />
          </Card>
        </>
      ) : null}

      {school && tab === 'grading' ? (
        <>
          <SectionHeader
            title="Assessment structure"
            subtitle="CA1, CA2 and Exam maxima must total 100"
          />
          <Card>
            <View style={styles.tripleRow}>
              <Input
                label="CA1 max"
                value={grading.ca1Max}
                onChangeText={(value) =>
                  setGrading((previous) => ({
                    ...previous,
                    ca1Max: value.replace(/[^0-9]/g, ''),
                  }))
                }
                keyboardType="number-pad"
                style={styles.tripleField}
              />
              <Input
                label="CA2 max"
                value={grading.ca2Max}
                onChangeText={(value) =>
                  setGrading((previous) => ({
                    ...previous,
                    ca2Max: value.replace(/[^0-9]/g, ''),
                  }))
                }
                keyboardType="number-pad"
                style={styles.tripleField}
              />
              <Input
                label="Exam max"
                value={grading.examMax}
                onChangeText={(value) =>
                  setGrading((previous) => ({
                    ...previous,
                    examMax: value.replace(/[^0-9]/g, ''),
                  }))
                }
                keyboardType="number-pad"
                style={styles.tripleField}
              />
            </View>
            <Text style={styles.hint}>
              Total:{' '}
              {Number(grading.ca1Max || 0) +
                Number(grading.ca2Max || 0) +
                Number(grading.examMax || 0)}
              /100
            </Text>
          </Card>

          <SectionHeader
            title="Grading scale"
            subtitle="Used for scores, averages and report cards"
            action={
              <Button size="sm" variant="soft" onPress={addScaleRow}>
                Add grade
              </Button>
            }
          />

          <Card style={styles.scaleCard}>
            {!grading.gradingScale.length ? (
              <Text style={styles.emptyText}>
                No grading scale yet. Add grade bands such as A1 (75–100), B2 (70–74), and so on.
              </Text>
            ) : null}
            {grading.gradingScale.map((row, index) => (
              <View key={index} style={[styles.scaleRow, index > 0 && styles.scaleBorder]}>
                <Input
                  label="Grade"
                  value={row.grade}
                  onChangeText={updateScale(index, 'grade')}
                  placeholder="Enter grade"
                  autoCapitalize="characters"
                  style={styles.gradeField}
                />
                <Input
                  label="Min"
                  value={row.min}
                  onChangeText={(value) =>
                    updateScale(index, 'min')(value.replace(/[^0-9]/g, ''))
                  }
                  keyboardType="number-pad"
                  style={styles.rangeField}
                />
                <Input
                  label="Max"
                  value={row.max}
                  onChangeText={(value) =>
                    updateScale(index, 'max')(value.replace(/[^0-9]/g, ''))
                  }
                  keyboardType="number-pad"
                  style={styles.rangeField}
                />
                <Pressable
                  onPress={() => removeScaleRow(index)}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.removeButton,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons name="close" size={16} color={colors.danger} />
                </Pressable>
              </View>
            ))}
          </Card>

          <SectionHeader
            title="School days"
            subtitle="Used when calculating expected attendance"
          />
          <Card>
            <View style={styles.daysRow}>
              {DAYS.map((day) => {
                const active = grading.attendanceDays.includes(day.value);
                return (
                  <Pressable
                    key={day.value}
                    onPress={() => toggleDay(day.value)}
                    style={({ pressed }) => [
                      styles.dayChip,
                      active && styles.dayChipActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.dayText, active && styles.dayTextActive]}>
                      {day.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.hint}>
              Attendance reports treat these weekdays as school days. Attendance itself can still be
              marked on any date.
            </Text>
          </Card>

          <Button
            loading={pending}
            onPress={saveGrading}
            style={{ marginTop: 14 }}
            icon={<Ionicons name="save-outline" size={17} color={colors.white} />}
          >
            Save grading settings
          </Button>
        </>
      ) : null}

    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  tripleRow: { flexDirection: 'row', gap: 8 },
  tripleField: { flex: 1 },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    color: colors.subtle,
  },
  scaleCard: { padding: 14 },
  scaleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 7 },
  scaleBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 10,
    paddingTop: 10,
  },
  gradeField: { flex: 1.1, marginBottom: 0 },
  rangeField: { flex: 1, marginBottom: 0 },
  removeButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 17,
    color: colors.muted,
  },
  daysRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 10 },
  dayChip: {
    minWidth: 42,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.muted },
  dayTextActive: { color: colors.white, fontFamily: fonts.bold },
  pressed: { opacity: 0.82 },
}));
