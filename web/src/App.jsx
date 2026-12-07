import { useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { AppLayout } from './components/Layout.jsx';
import { LogoMark } from './components/Brand.jsx';
import { Spinner } from './components/ui.jsx';

import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Students from './pages/Students.jsx';
import StudentProfile from './pages/StudentProfile.jsx';
import Staff from './pages/Staff.jsx';
import Academics from './pages/Academics.jsx';
import Attendance from './pages/Attendance.jsx';
import Results from './pages/Results.jsx';
import Fees from './pages/Fees.jsx';
import Announcements from './pages/Announcements.jsx';
import Settings from './pages/Settings.jsx';
import Billing from './pages/Billing.jsx';
import BillingVerify from './pages/BillingVerify.jsx';
import NotFound from './pages/NotFound.jsx';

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

export default function App() {
  return (
    <>
      <ScrollToTop />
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
    </>
  );
}
