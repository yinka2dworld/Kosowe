import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  Avatar,
  Badge,
  Card,
  PageHeader,
  Screen,
  SectionHeader,
  ToggleRow,
} from '../../components/UI';
import { Logo } from '../../components/Brand';
import { fullName, statusLabel, termLabel } from '../../lib/format';
import { colors, fonts, radius, createThemedStyles } from '../../theme';
import { useTheme } from '../../context/ThemeContext';

function MenuGroup({ title, subtitle, items }) {
  const navigation = useNavigation();

  return (
    <View>
      <SectionHeader title={title} subtitle={subtitle} />
      <Card padded={false} style={styles.menuCard}>
        {items.map((item, index) => (
          <Pressable
            key={item.screen + item.title}
            onPress={() => navigation.navigate(item.screen, item.params)}
            style={({ pressed }) => [
              styles.row,
              index > 0 && styles.rowBorder,
              pressed && styles.rowPressed,
            ]}
          >
            <View
              style={[
                styles.rowIcon,
                { backgroundColor: item.soft || colors.brand50 },
              ]}
            >
              <Ionicons name={item.icon} size={18} color={item.color || colors.brand700} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={colors.subtle} />
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

export default function MoreScreen() {
  const navigation = useNavigation();
  const { user, school, current, trialTerms, trialSessions } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const isAdmin = user?.role === 'admin';
  const isOfficeStaff = user?.role === 'adminStaff';

  // Only add shortcuts that are not already reachable from the role's tabs.
  const management = isAdmin
    ? [
        {
          title: 'Staff',
          subtitle: 'Staff accounts and teaching assignments',
          icon: 'people-circle-outline',
          screen: 'Staff',
        },
        {
          title: 'Attendance',
          subtitle: 'Mark and review class registers',
          icon: 'calendar-clear-outline',
          screen: 'Attendance',
        },
        {
          title: 'Results',
          subtitle: 'Enter, save and publish score sheets',
          icon: 'document-text-outline',
          screen: 'Results',
        },
        {
          title: 'Announcements',
          subtitle: 'School news and updates',
          icon: 'megaphone-outline',
          screen: 'Announcements',
        },
      ]
    : isOfficeStaff
      ? []
      : [
          {
            title: 'Announcements',
            subtitle: 'School news and updates',
            icon: 'megaphone-outline',
            screen: 'Announcements',
          },
        ];

  const administration = isAdmin
    ? [
        {
          title: 'School settings',
          subtitle: 'Profile, grading scale and account security',
          icon: 'settings-outline',
          screen: 'Settings',
        },
        {
          title: 'Billing & subscription',
          subtitle: `${statusLabel(school?.subscription?.plan)} plan · ${
            school?.subscription?.status === 'trialing'
              ? `${trialSessions}-session (${trialTerms}-term) free trial · ${
                  school?.subscription?.trialDaysLeft || 0
                } days left`
              : statusLabel(school?.subscription?.status)
          }`,
          icon: 'card-outline',
          screen: 'Billing',
        },
      ]
    : [];

  return (
    <Screen>
      <PageHeader
        eyebrow="Workspace"
        title="More"
        description="Everything else you need to run your part of the school."
      />

      <Card style={styles.appearanceCard}>
        <ToggleRow
          label="Dark mode"
          description="Use a darker appearance for this device."
          value={isDark}
          onValueChange={toggleTheme}
        />
      </Card>

      <Card style={styles.profileCard} onPress={() => navigation.navigate('Account')}>
        <View style={styles.profileRow}>
          <Avatar person={user} uri={user?.avatarUrl} size={50} />
          <View style={styles.flex}>
            <Text style={styles.profileName}>{fullName(user)}</Text>
            <Text style={styles.profileMeta} numberOfLines={1}>
              {statusLabel(user?.role)} · {school?.name}
            </Text>
            <Badge
              toneName={user?.role === 'admin' ? 'brand' : 'info'}
              dot
              style={{ marginTop: 5 }}
            >
              {isAdmin ? 'Administrator' : isOfficeStaff ? 'Administrative staff' : 'Teacher'}
            </Badge>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.white} />
        </View>
        <View style={styles.profileFooter}>
          <Ionicons name="calendar-outline" size={14} color="rgba(255,255,255,0.65)" />
          <Text style={styles.profileTerm}>{termLabel(current?.term)}</Text>
        </View>
      </Card>

      {management.length ? (
        <MenuGroup
          title={isAdmin ? 'School management' : 'My teaching workspace'}
          subtitle={
            isAdmin
              ? 'People, attendance, results and communication tools'
              : 'Announcements for your school'
          }
          items={management}
        />
      ) : null}

      {administration.length ? (
        <MenuGroup
          title="Administration"
          subtitle="School configuration and subscription"
          items={administration}
        />
      ) : null}

      <Card style={styles.aboutCard}>
        <View style={styles.aboutRow}>
          <Logo size={32} />
          <Badge toneName="neutral" style={styles.versionBadge}>
            v1.0.0
          </Badge>
        </View>
        <Text style={styles.aboutText}>
          Kosowe is a product of RainIO Technologies Limited — school management for modern
          Nigerian nursery, primary and secondary schools.
        </Text>
      </Card>

      <Text style={styles.footer}>
        © {new Date().getFullYear()} RainIO Technologies Limited
      </Text>
    </Screen>
  );
}

const styles = createThemedStyles(() => ({
  flex: { flex: 1 },
  profileCard: {
    backgroundColor: colors.chalk,
    borderColor: colors.chalkMid,
    padding: 0,
    overflow: 'hidden',
  },
  appearanceCard: { marginBottom: 14 },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 15,
  },
  profileName: {
    fontFamily: fonts.display, fontWeight: '700',
    fontSize: 16,
    color: colors.white,
    letterSpacing: -0.2,
  },
  profileMeta: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 10,
    color: 'rgba(216,239,226,0.6)',
  },
  profileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  profileTerm: {
    fontFamily: fonts.medium,
    fontSize: 9.5,
    color: 'rgba(255,255,255,0.65)',
  },
  menuCard: { overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  rowPressed: { backgroundColor: colors.brand50 },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.text },
  rowSubtitle: {
    marginTop: 2,
    fontFamily: fonts.regular,
    fontSize: 9.5,
    lineHeight: 14,
    color: colors.muted,
  },
  aboutCard: { marginTop: 22, padding: 15, borderRadius: radius.lg },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  versionBadge: { alignSelf: 'center' },
  aboutText: {
    marginTop: 12,
    fontFamily: fonts.regular,
    fontSize: 10.5,
    lineHeight: 17,
    color: colors.muted,
  },
  footer: {
    marginTop: 16,
    marginBottom: 4,
    fontFamily: fonts.medium,
    fontSize: 9,
    textAlign: 'center',
    color: colors.subtle,
  },
}));
