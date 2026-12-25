import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { AppTabBar } from './TabBar';
import { BootScreen } from '../components/BootScreen';

import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';

import DashboardScreen from '../screens/staff/DashboardScreen';
import StudentsScreen from '../screens/staff/StudentsScreen';
import AcademicsScreen from '../screens/staff/AcademicsScreen';
import FeesScreen from '../screens/staff/FeesScreen';
import MoreScreen from '../screens/staff/MoreScreen';
import AttendanceScreen from '../screens/staff/AttendanceScreen';
import ResultsScreen from '../screens/staff/ResultsScreen';
import StaffScreen from '../screens/staff/StaffScreen';
import StaffFormScreen from '../screens/staff/StaffFormScreen';
import StudentProfileScreen from '../screens/staff/StudentProfileScreen';
import StudentFormScreen from '../screens/staff/StudentFormScreen';
import AnnouncementsScreen from '../screens/staff/AnnouncementsScreen';
import BillingScreen from '../screens/staff/BillingScreen';
import InvoiceCreateScreen from '../screens/staff/InvoiceCreateScreen';
import InvoiceDetailScreen from '../screens/staff/InvoiceDetailScreen';
import ReportCardScreen from '../screens/staff/ReportCardScreen';
import SettingsScreen from '../screens/staff/SettingsScreen';
import AccountScreen from '../screens/staff/AccountScreen';


const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

/* Embedded screens render an in-page header instead of a back button. */
function StudentsTabScreen() {
  return <StudentsScreen embedded />;
}

function AcademicsTabScreen() {
  return <AcademicsScreen embedded />;
}

function FeesTabScreen() {
  return <FeesScreen embedded />;
}

function AttendanceTabScreen() {
  return <AttendanceScreen embedded />;
}

function ResultsTabScreen() {
  return <ResultsScreen embedded />;
}

function tabScreenOptions(themeColors) {
  return {
    headerShown: false,
    tabBarHideOnKeyboard: true,
    sceneStyle: { backgroundColor: themeColors.bg },
    animation: 'shift',
  };
}

function AdminTabs() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator screenOptions={tabScreenOptions(colors)} tabBar={(props) => <AppTabBar {...props} />}>
      <Tab.Screen name="HomeTab" component={DashboardScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="StudentsTab" component={StudentsTabScreen} options={{ title: 'Students' }} />
      <Tab.Screen name="AcademicsTab" component={AcademicsTabScreen} options={{ title: 'Academics' }} />
      <Tab.Screen name="FeesTab" component={FeesTabScreen} options={{ title: 'Fees' }} />
      <Tab.Screen name="MoreTab" component={MoreScreen} options={{ title: 'More' }} />
    </Tab.Navigator>
  );
}

function TeacherTabs() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator screenOptions={tabScreenOptions(colors)} tabBar={(props) => <AppTabBar {...props} />}>
      <Tab.Screen name="HomeTab" component={DashboardScreen} options={{ title: 'Home' }} />
      <Tab.Screen name="StudentsTab" component={StudentsTabScreen} options={{ title: 'Students' }} />
      <Tab.Screen name="AttendanceTab" component={AttendanceTabScreen} options={{ title: 'Attendance' }} />
      <Tab.Screen name="ResultsTab" component={ResultsTabScreen} options={{ title: 'Results' }} />
      <Tab.Screen name="MoreTab" component={MoreScreen} options={{ title: 'More' }} />
    </Tab.Navigator>
  );
}

function OfficeTabs() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator screenOptions={tabScreenOptions(colors)} tabBar={(props) => <AppTabBar {...props} />}>
      <Tab.Screen name="FeesTab" component={FeesTabScreen} options={{ title: 'Fees' }} />
      <Tab.Screen name="AnnouncementsTab" component={AnnouncementsScreen} options={{ title: 'News' }} />
      <Tab.Screen name="MoreTab" component={MoreScreen} options={{ title: 'More' }} />
    </Tab.Navigator>
  );
}

function RoleTabs() {
  const { user } = useAuth();
  const role = user?.role;

  if (role === 'teacher') return <TeacherTabs />;
  if (role === 'admin' || role === 'superadmin') return <AdminTabs />;
  if (role === 'adminStaff') return <OfficeTabs />;
  return null;
}

export default function RootNavigator() {
  const { user, loading } = useAuth();
  const { colors } = useTheme();

  if (loading) return <BootScreen />;

  const stackScreenOptions = {
    headerShown: false,
    contentStyle: { backgroundColor: colors.bg },
    animation: 'slide_from_right',
  };

  if (!user) {
    return (
      <Stack.Navigator screenOptions={stackScreenOptions}>
        <Stack.Screen name="Login" component={LoginScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="Register" component={RegisterScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Tabs" component={RoleTabs} options={{ animation: 'fade' }} />

      <Stack.Screen name="Billing" component={BillingScreen} />
      <Stack.Screen name="Academics" component={AcademicsScreen} />
      <Stack.Screen name="Students" component={StudentsScreen} />
      <Stack.Screen name="Staff" component={StaffScreen} />
      <Stack.Screen name="Attendance" component={AttendanceScreen} />
      <Stack.Screen name="Results" component={ResultsScreen} />
      <Stack.Screen name="Announcements" component={AnnouncementsScreen} />
      <Stack.Screen name="Fees" component={FeesScreen} />
      <Stack.Screen name="InvoiceCreate" component={InvoiceCreateScreen} />
      <Stack.Screen name="InvoiceDetail" component={InvoiceDetailScreen} />
      <Stack.Screen name="StudentProfile" component={StudentProfileScreen} />
      <Stack.Screen name="StudentForm" component={StudentFormScreen} />
      <Stack.Screen name="StaffForm" component={StaffFormScreen} />
      <Stack.Screen name="ReportCard" component={ReportCardScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="Account" component={AccountScreen} />
    </Stack.Navigator>
  );
}
