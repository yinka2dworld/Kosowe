import { useEffect, useState } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { api, getErrorMessage } from '../../lib/api';
import { useAction } from '../../lib/useAction';
import { useToast } from '../../context/ToastContext';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Fab,
  LoadingState,
  Screen,
  SearchInput,
  Segmented,
  StackHeader,
} from '../../components/UI';
import { formatDate, fullName, statusLabel } from '../../lib/format';
import { colors, fonts, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

export default function StaffScreen() {
  useTheme();
  const navigation = useNavigation();
  const { run } = useAction();
  const { show } = useToast();
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [status, setStatus] = useState('all');

  useEffect(() => {
    const timeout = setTimeout(() => setSearchQuery(search.trim()), 350);
    return () => clearTimeout(timeout);
  }, [search]);

  const staff = useQuery({
    queryKey: ['staff', searchQuery, status],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '100' });
      if (searchQuery) params.set('search', searchQuery);
      if (status !== 'all') params.set('status', status);
      return api.get(`/staff?${params.toString()}`);
    },
  });

  const refreshControl = (
    <RefreshControl
      refreshing={staff.isRefetching}
      onRefresh={staff.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  const items = staff.data?.items || [];
  const total = staff.data?.pagination?.total ?? items.length;

  function confirmArchive(member) {
    Alert.alert(
      'Archive this staff member?',
      `${fullName(member.user) || 'This staff member'} will lose access immediately. Historical records are kept.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            const result = await run(() => api.delete(`/staff/${member.id}`), {
              success: 'Staff member archived.',
              invalidate: [['staff'], ['overview'], ['academics']],
            });
            if (result) show('Historical records are preserved.', 'info');
          },
        },
      ]
    );
  }

  return (
    <View style={styles.root}>
      <Screen refreshControl={refreshControl}>
        <StackHeader
          title="Staff"
          subtitle="Teacher and administrative staff accounts."
        />

        <SearchInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, email or staff number…"
        />
        <View style={styles.filterRow}>
          <Segmented
            options={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Archived' },
            ]}
            value={status}
            onChange={setStatus}
          />
          <Text style={styles.total}>{total} staff</Text>
        </View>

        <View style={styles.list}>
          {staff.isLoading ? <LoadingState label="Loading staff…" /> : null}
          {staff.isError ? (
            <ErrorState message={getErrorMessage(staff.error)} onRetry={staff.refetch} />
          ) : null}

          {!staff.isLoading && !staff.isError && !items.length ? (
            <Card>
              <EmptyState
                icon="people-circle-outline"
                title={searchQuery || status !== 'all' ? 'No staff match' : 'No staff yet'}
                description="Add teachers or administrative staff and assign their workspace access."
                action={
                  <Text
                    style={styles.emptyAction}
                    onPress={() => navigation.navigate('StaffForm')}
                  >
                    Add a staff member
                  </Text>
                }
              />
            </Card>
          ) : null}

          {items.map((member) => (
            <Card key={member.id} style={styles.memberCard} padded={false}>
              <View style={styles.memberRow}>
                <Avatar
                  person={member.user}
                  uri={member.user?.avatarUrl}
                  size={44}
                />
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {fullName(member.user) || member.staffNo}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {member.staffNo} · {member.designation || 'Teacher'}
                    {member.department ? ` · ${member.department}` : ''}
                  </Text>
                  <Text style={styles.assignments} numberOfLines={1}>
                    {member.classes?.length
                      ? `${member.classes.length} class${member.classes.length === 1 ? '' : 'es'} · ${member.subjects?.length || 0} subjects`
                      : 'No teaching assignments'}
                  </Text>
                </View>
                <Badge toneName={member.status === 'active' ? 'success' : 'neutral'} dot>
                  {member.status}
                </Badge>
              </View>
              <View style={styles.memberFooter}>
                <Text style={styles.joined}>Joined {formatDate(member.dateJoined)}</Text>
                <View style={styles.memberActions}>
                  <Text
                    style={styles.actionLink}
                    onPress={() =>
                      navigation.navigate('StaffForm', { staff: member })
                    }
                  >
                    Edit
                  </Text>
                  {member.status === 'active' ? (
                    <Text
                      style={[styles.actionLink, { color: colors.danger }]}
                      onPress={() => confirmArchive(member)}
                    >
                      Archive
                    </Text>
                  ) : null}
                </View>
              </View>
            </Card>
          ))}
        </View>
      </Screen>

      <Fab onPress={() => navigation.navigate('StaffForm')} icon="add" label="Add staff" />
    </View>
  );
}

const styles = createThemedStyles(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
    marginBottom: 2,
  },
  total: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.subtle },
  list: { marginTop: 12, gap: 8 },
  memberCard: { padding: 13 },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  name: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  meta: { marginTop: 2, fontFamily: fonts.regular, fontSize: 10, color: colors.muted },
  assignments: { marginTop: 2, fontFamily: fonts.regular, fontSize: 9.5, color: colors.subtle },
  memberFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  joined: { fontFamily: fonts.regular, fontSize: 9.5, color: colors.subtle },
  memberActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  actionLink: { fontFamily: fonts.bold, fontSize: 10.5, color: colors.brand700 },
  emptyAction: { fontFamily: fonts.bold, fontSize: 12, color: colors.brand700 },
}));
