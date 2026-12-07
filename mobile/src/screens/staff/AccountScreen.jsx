import { useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useAction } from '../../lib/useAction';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Divider,
  Input,
  KeyValue,
  Screen,
  SectionHeader,
  Sheet,
  StackHeader,
} from '../../components/UI';
import {
  formatDate,
  fullName,
  statusLabel,
  termLabel,
} from '../../lib/format';
import { colors, fonts, radius } from '../../theme';
import { disableMobilePush, enableMobilePush } from '../../lib/notifications';
import { getItem } from '../../lib/storage';
import { useToast } from '../../context/ToastContext';

const roleTones = {
  admin: 'brand',
  teacher: 'info',
  student: 'success',
  parent: 'warning',
};

function PasswordSheet({ visible, onClose }) {
  const { run, pending } = useAction();
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirm: '',
  });
  const [error, setError] = useState('');

  function update(key) {
    return (value) => setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function submit() {
    setError('');
    if (!form.currentPassword) {
      setError('Enter your current password.');
      return;
    }
    if (form.newPassword.length < 8) {
      setError('The new password must be at least 8 characters.');
      return;
    }
    if (form.newPassword !== form.confirm) {
      setError('The new passwords do not match.');
      return;
    }
    const result = await run(
      () =>
        api.patch('/auth/password', {
          currentPassword: form.currentPassword,
          newPassword: form.newPassword,
        }),
      { success: 'Password changed.' }
    );
    if (result) {
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      onClose();
    }
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Change password"
      description="Use at least 8 characters, including a number."
      footer={
        <>
          <Button variant="secondary" onPress={onClose} disabled={pending} style={{ flex: 1 }}>
            Cancel
          </Button>
          <Button onPress={submit} loading={pending} style={{ flex: 1.4 }}>
            Update password
          </Button>
        </>
      }
    >
      {error ? (
        <View style={styles.formError}>
          <Text style={styles.formErrorText}>{error}</Text>
        </View>
      ) : null}
      <Input
        label="Current password *"
        value={form.currentPassword}
        onChangeText={update('currentPassword')}
        secureTextEntry
        autoCapitalize="none"
      />
      <Input
        label="New password *"
        value={form.newPassword}
        onChangeText={update('newPassword')}
        secureTextEntry
        autoCapitalize="none"
      />
      <Input
        label="Confirm new password *"
        value={form.confirm}
        onChangeText={update('confirm')}
        secureTextEntry
        autoCapitalize="none"
        style={{ marginBottom: 4 }}
      />
    </Sheet>
  );
}

export default function AccountScreen() {
  const { user, school, staff, current, refreshMe, logout } = useAuth();
  const { show } = useToast();
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);


  useEffect(() => {
    getItem('kosowe_expo_push_token').then((token) => setNotificationsEnabled(Boolean(token)));
  }, []);

  function confirmLogout() {
    Alert.alert('Sign out of Kosowe?', 'You can sign back in at any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => logout() },
    ]);
  }

  async function handleEnableNotifications() {
    setNotificationsLoading(true);
    try {
      if (notificationsEnabled) {
        await disableMobilePush();
        setNotificationsEnabled(false);
        show('Background announcements are disabled on this device.', 'success');
      } else {
        await enableMobilePush();
        setNotificationsEnabled(true);
        show('Background announcements are enabled on this device.', 'success');
      }
    } catch (error) {
      Alert.alert('Notifications not enabled', error.message);
    } finally {
      setNotificationsLoading(false);
    }
  }

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => refreshMe().catch(() => {})}
          tintColor={colors.brand600}
          colors={[colors.brand600]}
        />
      }
    >
      <StackHeader title="My account" subtitle="Your profile, security and school access." />

      <Card style={styles.hero} padded={false}>
        <View style={styles.heroInner}>
          <Avatar
            person={user}
            uri={user?.avatarUrl}
            size={62}
            style={styles.heroAvatar}
          />
          <View style={styles.flex}>
            <Text style={styles.heroName}>{fullName(user) || 'Kosowe user'}</Text>
            <Text style={styles.heroEmail}>{user?.email}</Text>
            <View style={styles.heroBadges}>
              <Badge toneName={roleTones[user?.role] || 'neutral'} dot>
                {statusLabel(user?.role)}
              </Badge>
              <Badge toneName={user?.status === 'active' ? 'success' : 'neutral'}>
                {user?.status || 'active'}
              </Badge>
            </View>
          </View>
        </View>
        <View style={styles.heroSchool}>
          <Ionicons name="business-outline" size={15} color={colors.brand700} />
          <Text style={styles.heroSchoolText} numberOfLines={1}>
            {school?.name}
          </Text>
        </View>
      </Card>

      <SectionHeader title="Contact & access" />
      <Card>
        <KeyValue label="Email" value={user?.email} />
        <KeyValue label="Phone" value={user?.phone} />
        <KeyValue label="Role" value={statusLabel(user?.role)} />
        <KeyValue label="Last sign-in" value={formatDate(user?.lastLoginAt)} />
        <Divider />
        <KeyValue label="Current session" value={current?.session?.name} />
        <KeyValue label="Current term" value={termLabel(current?.term)} />
        <KeyValue
          label="Subscription"
          value={`${statusLabel(school?.subscription?.plan)} · ${
            school?.subscription?.status === 'trialing'
              ? `Trial · ${school?.subscription?.trialDaysLeft || 0} days left`
              : statusLabel(school?.subscription?.status)
          }`}
        />
      </Card>

      {user?.role === 'teacher' ? (
        <>
          <SectionHeader title="Staff profile" />
          <Card>
            <KeyValue label="Staff number" value={staff?.staffNo} />
            <KeyValue label="Designation" value={staff?.designation} />
            <KeyValue label="Department" value={staff?.department} />
            <KeyValue label="Qualification" value={staff?.qualification} />
            <View style={styles.assignmentBlock}>
              <Text style={styles.assignmentLabel}>Classes</Text>
              <Text style={styles.assignmentValue}>
                {staff?.classes?.length
                  ? staff.classes.map((klass) => klass.name).join(', ')
                  : 'No classes assigned'}
              </Text>
            </View>
            <View style={styles.assignmentBlock}>
              <Text style={styles.assignmentLabel}>Subjects</Text>
              <Text style={styles.assignmentValue}>
                {staff?.subjects?.length
                  ? staff.subjects.map((subject) => subject.name).join(', ')
                  : 'No subjects assigned'}
              </Text>
            </View>
          </Card>
        </>
      ) : null}

      <SectionHeader title="Security" />
      <Card>
        <Button
          variant="secondary"
          onPress={() => setPasswordOpen(true)}
          icon={<Ionicons name="key-outline" size={17} color={colors.text} />}
        >
          Change password
        </Button>
        <Text style={styles.securityHint}>
          Passwords are hashed and never shown. Signing out revokes the session on this device.
        </Text>
      </Card>

      <SectionHeader title="Notifications" />
      <Card>
        <Text style={styles.securityHint}>
          Get announcement alerts with sound when Kosowe is in the background or closed.
        </Text>
        <Button
          variant="secondary"
          loading={notificationsLoading}
          onPress={handleEnableNotifications}
          icon={
            <Ionicons
              name={notificationsEnabled ? 'notifications-off-outline' : 'notifications-outline'}
              size={17}
              color={colors.text}
            />
          }
        >
          {notificationsEnabled ? 'Disable background notifications' : 'Enable background notifications'}
        </Button>
      </Card>

      <Text style={styles.version}>Kosowe Mobile · 1.0.0</Text>

      <Button
        variant="danger"
        onPress={confirmLogout}
        style={{ marginTop: 14 }}
        icon={<Ionicons name="log-out-outline" size={18} color={colors.white} />}
      >
        Sign out
      </Button>

      <PasswordSheet
        visible={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { overflow: 'hidden' },
  heroInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    backgroundColor: colors.brand950,
  },
  heroAvatar: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)' },
  heroName: {
    fontFamily: fonts.extrabold,
    fontSize: 18,
    letterSpacing: -0.3,
    color: colors.white,
  },
  heroEmail: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: 'rgba(216,239,226,0.65)',
  },
  heroBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 8 },
  heroSchool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  heroSchoolText: { flex: 1, fontFamily: fonts.semibold, fontSize: 11.5, color: colors.text },
  assignmentBlock: { paddingTop: 9, borderTopWidth: 1, borderTopColor: colors.border, marginTop: 6 },
  assignmentLabel: {
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: colors.subtle,
  },
  assignmentValue: {
    marginTop: 2,
    fontFamily: fonts.medium,
    fontSize: 11.5,
    lineHeight: 17,
    color: colors.text,
  },
  securityHint: {
    marginTop: 10,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    lineHeight: 15,
    color: colors.subtle,
    textAlign: 'center',
  },
  version: {
    marginTop: 18,
    fontFamily: fonts.medium,
    fontSize: 9,
    letterSpacing: 0.3,
    textAlign: 'center',
    color: colors.subtle,
  },
  formError: {
    borderWidth: 1,
    borderColor: '#fbd0da',
    backgroundColor: colors.dangerSoft,
    borderRadius: radius.sm,
    padding: 10,
    marginBottom: 12,
  },
  formErrorText: { fontFamily: fonts.medium, fontSize: 11, color: colors.danger },
});
