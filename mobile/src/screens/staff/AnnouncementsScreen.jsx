import { useEffect, useState } from 'react';
import {
  Alert,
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
import { useBootstrap } from '../../lib/hooks';
import { useAction } from '../../lib/useAction';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Screen,
  SearchInput,
  SectionHeader,
  SelectField,
  Sheet,
  StackHeader,
  ToggleRow,
} from '../../components/UI';
import { formatDateTime, fullName, plural, statusLabel } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';

import { useTheme } from '../../context/ThemeContext';

const audienceOptions = [
  { value: 'all', label: 'All staff' },
  { value: 'teachers', label: 'Teachers only' },
  { value: 'class', label: 'A single class' },
];

const audienceTones = {
  all: 'brand',
  teachers: 'info',
  class: 'neutral',
};

const emptyForm = {
  title: '',
  body: '',
  audience: 'all',
  classId: '',
  pinned: false,
};

function AnnouncementSheet({ visible, onClose, announcement, classes = [] }) {
  const { run, pending } = useAction();
  const editing = Boolean(announcement?.id);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    if (!visible) return;
    setForm(
      announcement
        ? {
            title: announcement.title || '',
            body: announcement.body || '',
            audience: announcement.audience || 'all',
            classId: announcement.class?.id || announcement.class?._id || announcement.class || '',
            pinned: Boolean(announcement.pinned),
          }
        : { ...emptyForm }
    );
  }, [visible, announcement]);

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function submit() {
    if (form.title.trim().length < 2 || form.body.trim().length < 2) {
      Alert.alert('Check announcement', 'Enter a title and message with at least two characters.');
      return;
    }
    if (form.audience === 'class' && !form.classId) {
      Alert.alert('Select a class', 'Choose the class that should receive this announcement.');
      return;
    }
    const payload = {
      title: form.title.trim(),
      body: form.body.trim(),
      audience: form.audience,
      pinned: form.pinned,
    };
    if (form.audience === 'class') payload.classId = form.classId;

    const result = await run(
      () =>
        editing
          ? api.patch(`/announcements/${announcement.id}`, payload)
          : api.post('/announcements', payload),
      {
        success: editing ? 'Announcement updated.' : 'Announcement published.',
        invalidate: [['announcements'], ['overview']],
      }
    );
    if (result) onClose();
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Edit announcement' : 'New announcement'}
      description="Publish school news to the people who need it."
      footer={
        <>
          <Button variant="secondary" onPress={onClose} disabled={pending} style={{ flex: 1 }}>
            Cancel
          </Button>
          <Button onPress={submit} loading={pending} style={{ flex: 1.4 }}>
            {editing ? 'Save changes' : 'Publish'}
          </Button>
        </>
      }
    >
      <Input
        label="Title *"
        value={form.title}
        onChangeText={update('title')}
        placeholder="Enter announcement title"
        autoCapitalize="sentences"
        maxLength={160}
      />
      <Input
        label="Message *"
        value={form.body}
        onChangeText={update('body')}
        placeholder="Write the announcement…"
        multiline
        inputStyle={styles.bodyInput}
        maxLength={5000}
      />
      <SelectField
        label="Audience"
        value={form.audience}
        options={audienceOptions}
        onChange={update('audience')}
      />
      {form.audience === 'class' ? (
        <SelectField
          label="Class *"
          value={form.classId}
          options={classes.map((klass) => ({ value: klass.id, label: klass.name }))}
          onChange={update('classId')}
          placeholder="Select a class"
        />
      ) : null}
      <ToggleRow
        label="Pin to the top"
        description="Pinned announcements stay above the rest of the feed."
        value={form.pinned}
        onValueChange={update('pinned')}
      />
    </Sheet>
  );
}

export default function AnnouncementsScreen() {
  useTheme();
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'adminStaff';
  const bootstrap = useBootstrap();
  const { run } = useAction();
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [target, setTarget] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => setSearchQuery(search.trim()), 350);
    return () => clearTimeout(timeout);
  }, [search]);

  const announcements = useQuery({
    queryKey: ['announcements', searchQuery],
    queryFn: () => {
      const params = new URLSearchParams({ limit: '100' });
      if (searchQuery) params.set('search', searchQuery);
      return api.get(`/announcements?${params.toString()}`);
    },
  });

  const refreshControl = (
    <RefreshControl
      refreshing={announcements.isRefetching}
      onRefresh={announcements.refetch}
      tintColor={colors.brand600}
      colors={[colors.brand600]}
    />
  );

  const items = announcements.data?.items || [];

  function confirmDelete(announcement) {
    Alert.alert(
      'Delete this announcement?',
      'It will be removed from staff feeds immediately.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            run(() => api.delete(`/announcements/${announcement.id}`), {
              success: 'Announcement deleted.',
              invalidate: [['announcements'], ['overview']],
            }),
        },
      ]
    );
  }

  return (
    <Screen refreshControl={refreshControl}>
      <StackHeader
        title="Announcements"
        subtitle={
          canManage ? 'School news and reminders for staff.' : 'News from your school.'
        }
        right={
          canManage ? (
            <Button
              size="sm"
              onPress={() => {
                setTarget(null);
                setSheetOpen(true);
              }}
              icon={<Ionicons name="add" size={16} color={colors.white} />}
            >
              New
            </Button>
          ) : null
        }
      />

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search announcements…"
        maxLength={120}
      />

      <View style={styles.countRow}>
        <Text style={styles.countLabel}>{plural(items.length, 'announcement')}</Text>
        <Badge toneName="brand" dot>
          {canManage ? 'Manage' : 'Read only'}
        </Badge>
      </View>

      <View style={styles.list}>
        {announcements.isLoading ? <LoadingState label="Loading announcements…" /> : null}
        {announcements.isError ? (
          <ErrorState
            message={getErrorMessage(announcements.error)}
            onRetry={announcements.refetch}
          />
        ) : null}

        {!announcements.isLoading && !announcements.isError && !items.length ? (
          <Card>
            <EmptyState
              icon="megaphone-outline"
              title={searchQuery ? 'No announcements match' : 'No announcements yet'}
              description={
                canManage
                  ? 'Publish school news to keep your staff informed.'
                  : 'School announcements will appear here.'
              }
              action={
                canManage ? (
                  <Button
                    size="sm"
                    onPress={() => {
                      setTarget(null);
                      setSheetOpen(true);
                    }}
                  >
                    Write announcement
                  </Button>
                ) : null
              }
            />
          </Card>
        ) : null}

        {items.map((announcement) => (
          <Card
            key={announcement.id}
            style={[styles.card, announcement.pinned && styles.cardPinned]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.iconWrap}>
                <Ionicons
                  name={announcement.pinned ? 'megaphone' : 'notifications-outline'}
                  size={17}
                  color={colors.brand700}
                />
              </View>
              <View style={styles.flex}>
                <View style={styles.badgeRow}>
                  {announcement.pinned ? (
                    <Badge toneName="warning" dot>
                      Pinned
                    </Badge>
                  ) : null}
                  <Badge
                    toneName={audienceTones[announcement.audience] || 'neutral'}
                  >
                    {statusLabel(announcement.audience)}
                  </Badge>
                  {announcement.class?.name ? (
                    <Badge toneName="neutral">{announcement.class.name}</Badge>
                  ) : null}
                </View>
                <Text style={styles.title}>{announcement.title}</Text>
              </View>
            </View>

            <Text style={styles.body}>{announcement.body}</Text>

            <View style={styles.footer}>
              <Text style={styles.meta}>
                {fullName(announcement.author) || 'School office'} ·{' '}
                {formatDateTime(announcement.publishedAt || announcement.createdAt)}
              </Text>
              {canManage ? (
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Edit announcement: ${announcement.title}`}
                    hitSlop={8}
                    onPress={() => {
                      setTarget(announcement);
                      setSheetOpen(true);
                    }}
                  >
                    <Text style={styles.action}>Edit</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete announcement: ${announcement.title}`}
                    hitSlop={8}
                    onPress={() => confirmDelete(announcement)}
                  >
                    <Text style={[styles.action, { color: colors.danger }]}>Delete</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </Card>
        ))}
      </View>

      {canManage && items.length ? (
        <Button
          variant="soft"
          onPress={() => {
            setTarget(null);
            setSheetOpen(true);
          }}
          style={{ marginTop: 14 }}
          icon={<Ionicons name="megaphone-outline" size={17} color={colors.brand800} />}
        >
          Write another announcement
        </Button>
      ) : null}

      <AnnouncementSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        announcement={target}
        classes={bootstrap.data?.classes || []}
      />
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
    marginBottom: 2,
  },
  countLabel: { fontFamily: fonts.semibold, fontSize: 10.5, color: colors.subtle },
  list: { marginTop: 10, gap: 8 },
  card: { padding: 14 },
  cardPinned: { borderColor: colors.warningBorder, backgroundColor: colors.warningSoft },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.brand50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 4 },
  title: {
    fontFamily: fonts.bold,
    fontSize: 13.5,
    lineHeight: 19,
    color: colors.text,
  },
  body: {
    marginTop: 8,
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 18,
    color: colors.muted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  meta: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 9,
    lineHeight: 14,
    color: colors.subtle,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  action: { fontFamily: fonts.bold, fontSize: 10.5, color: colors.brand700 },
  bodyInput: { minHeight: 110 },
}));
