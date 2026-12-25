import { useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useMyClasses } from '../../lib/hooks';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Fab,
  LoadingState,
  PageHeader,
  Screen,
  SearchInput,
  Segmented,
  StackHeader,
} from '../../components/UI';
import { classLabel, fullName, plural } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const statusTones = {
  active: 'success',
  graduated: 'info',
  withdrawn: 'warning',
  suspended: 'danger',
};

export default function StudentsScreen({ embedded = false }) {
  useTheme();
  const { user } = useAuth();
  const navigation = useNavigation();
  const { classes } = useMyClasses();
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [classId, setClassId] = useState('all');
  const [status, setStatus] = useState('active');
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const timeout = setTimeout(() => setSearchQuery(search.trim()), 350);
    return () => clearTimeout(timeout);
  }, [search]);

  const students = useQuery({
    queryKey: ['students', searchQuery, classId, status],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '100', status });
      if (searchQuery) params.set('search', searchQuery);
      if (classId !== 'all') params.set('classId', classId);
      return api.get(`/students?${params.toString()}`);
    },
  });

  const classOptions = [
    { value: 'all', label: 'All classes' },
    ...classes.map((klass) => ({ value: klass.id, label: klass.name })),
  ];

  const refreshControl = (
    <RefreshControl
      refreshing={students.isRefetching}
      onRefresh={students.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  const items = students.data?.items || [];
  const total = students.data?.pagination?.total ?? items.length;

  return (
    <View style={styles.root}>
      <Screen refreshControl={refreshControl}>
        {embedded ? (
          <PageHeader
            eyebrow="Student records"
            title="Students"
            description="Admissions, guardians and class placement — all in one directory."
          />
        ) : (
          <StackHeader
            title="Students"
            subtitle="Admissions, guardians and class placement."
          />
        )}

        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, admission number or guardian…"
        />
        <View style={styles.filters}>
          <Segmented
            options={[
              { value: 'active', label: 'Active' },
              { value: 'all', label: 'All' },
            ]}
            value={status}
            onChange={setStatus}
          />
          <Text style={styles.total}>{plural(total, 'student')}</Text>
        </View>
        <Segmented options={classOptions} value={classId} onChange={setClassId} />

        <View style={styles.list}>
          {students.isLoading ? <LoadingState label="Loading students…" /> : null}
          {students.isError ? (
            <ErrorState message={getErrorMessage(students.error)} onRetry={students.refetch} />
          ) : null}

          {!students.isLoading && !students.isError && items.length === 0 ? (
            <Card>
              <EmptyState
                icon="people-outline"
                title={searchQuery || classId !== 'all' ? 'No students match' : 'No students yet'}
                description={
                  isAdmin
                    ? 'Admit your first student to start building the school roll.'
                    : 'Students in your assigned classes will appear here.'
                }
                action={
                  isAdmin ? (
                    <Text
                      style={styles.emptyAction}
                      onPress={() => navigation.navigate('StudentForm')}
                    >
                      Admit a student
                    </Text>
                  ) : null
                }
              />
            </Card>
          ) : null}

          {items.map((student) => (
            <Card
              key={student.id}
              padded={false}
              style={styles.studentCard}
              onPress={() =>
                navigation.navigate('StudentProfile', {
                  studentId: student.id,
                  studentName: fullName(student),
                })
              }
            >
              <View style={styles.studentRow}>
                <Avatar person={student} uri={student.photoUrl} size={44} />
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {fullName(student)}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {student.admissionNo} · {classLabel(student.class)}
                  </Text>
                </View>
                <Badge toneName={statusTones[student.status] || 'neutral'} dot>
                  {student.status}
                </Badge>
                <Ionicons name="chevron-forward" size={16} color={colors.subtle} />
              </View>
            </Card>
          ))}
        </View>
      </Screen>

      {isAdmin ? (
        <Fab onPress={() => navigation.navigate('StudentForm')} icon="add" label="Add student" />
      ) : null}
    </View>
  );
}

const styles = createThemedStyles(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 10,
  },
  total: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.subtle },
  list: { marginTop: 14, gap: 8 },
  studentCard: { padding: 13, borderRadius: radius.md + 2 },
  studentRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  name: { fontFamily: fonts.bold, fontSize: 13.5, color: colors.text },
  meta: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10.5, color: colors.muted },
  emptyAction: { fontFamily: fonts.bold, fontSize: 12, color: colors.brand700 },
}));
