import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { AppLayout } from './components/Layout.jsx';
import { LogoMark } from './components/Brand.jsx';
import { Spinner } from './components/ui.jsx';

const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Students = lazy(() => import('./pages/Students.jsx'));
const StudentProfile = lazy(() => import('./pages/StudentProfile.jsx'));
const Staff = lazy(() => import('./pages/Staff.jsx'));
const Academics = lazy(() => import('./pages/Academics.jsx'));
const Attendance = lazy(() => import('./pages/Attendance.jsx'));
const Results = lazy(() => import('./pages/Results.jsx'));
const Fees = lazy(() => import('./pages/Fees.jsx'));
const Announcements = lazy(() => import('./pages/Announcements.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Billing = lazy(() => import('./pages/Billing.jsx'));
const BillingVerify = lazy(() => import('./pages/BillingVerify.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

function roleHome(user) {
  if (!user) return '/login';
  if (user.role === 'adminStaff') return '/fees';
  return user.role === 'admin' || user.role === 'teacher' ? '/dashboard' : '/login';
}

function AuthLoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-brand-950">
      <div className="flex flex-col items-center gap-5 text-center">
        <LogoMark className="h-14 w-14" />
        <Spinner className="h-6 w-6 text-brand-200" />
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-brand-100/40">
          Preparing your school
        </p>
      </div>
    </div>
  );
}

function RequireAuth({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <AuthLoadingScreen />;
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }
  if (roles && !roles.includes(user.role)) return <Navigate to={roleHome(user)} replace />;
  return <Outlet />;
}

function GuestOnly() {
  const { user, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  if (user) return <Navigate to={roleHome(user)} replace />;
  return <Outlet />;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  return <Navigate to={roleHome(user)} replace />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function RouteLoadingScreen() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <Spinner className="h-6 w-6 text-brand-500" />
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<RouteLoadingScreen />}>
        <Routes>
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

        <Route element={<RequireAuth roles={['admin', 'teacher', 'adminStaff']} />}>
          <Route element={<AppLayout />}>
            <Route element={<RequireAuth roles={['admin', 'teacher']} />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/students" element={<Students />} />
              <Route path="/students/:id" element={<StudentProfile />} />
              <Route path="/academics" element={<Academics />} />
              <Route path="/attendance" element={<Attendance />} />
              <Route path="/results" element={<Results />} />
            </Route>
            <Route element={<RequireAuth roles={['admin', 'teacher', 'adminStaff']} />}>
              <Route path="/announcements" element={<Announcements />} />
            </Route>
            <Route element={<RequireAuth roles={['admin', 'adminStaff']} />}>
              <Route path="/fees" element={<Fees />} />
            </Route>
            <Route element={<RequireAuth roles={['admin']} />}>
              <Route path="/staff" element={<Staff />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/billing" element={<Billing />} />
              <Route path="/billing/verify" element={<BillingVerify />} />
            </Route>
          </Route>
        </Route>

        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}
