import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpenCheck,
  CalendarCheck2,
  ClipboardList,
  CreditCard,
  BellRing,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  School,
  Settings,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../lib/config.js';
import { useAuth } from '../context/AuthContext.jsx';
import { getAccessToken } from '../lib/session.js';
import { playAnnouncementSound } from '../lib/notificationSound.js';
import { disableWebPush, enableWebPush } from '../lib/webPush.js';
import { cn, formatDate } from '../lib/utils.js';
import { Avatar, ProgressBar } from './ui.jsx';
import { Logo, LogoMark } from './Brand.jsx';
import { ThemeToggle } from './ThemeToggle.jsx';

const adminGroups = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/students', label: 'Students', icon: Users },
      { to: '/staff', label: 'Staff', icon: UserCog },
    ],
  },
  {
    label: 'Academics',
    items: [
      { to: '/academics', label: 'Academics', icon: School },
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck2 },
      { to: '/results', label: 'Results', icon: ClipboardList },
    ],
  },
  {
    label: 'Finance',
    items: [
      { to: '/fees', label: 'Fees & invoices', icon: Wallet },
      { to: '/billing', label: 'Subscription', icon: CreditCard },
    ],
  },
  {
    label: 'School',
    items: [
      { to: '/announcements', label: 'Announcements', icon: Megaphone },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const teacherGroups = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/students', label: 'Students', icon: Users },
    ],
  },
  {
    label: 'Academics',
    items: [
      { to: '/academics', label: 'Academics', icon: School },
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck2 },
      { to: '/results', label: 'Results', icon: ClipboardList },
      { to: '/announcements', label: 'Announcements', icon: Megaphone },
    ],
  },
];

const officeGroups = [
  {
    label: 'Office',
    items: [
      { to: '/fees', label: 'Fees & invoices', icon: Wallet },
      { to: '/announcements', label: 'Announcements', icon: Megaphone },
    ],
  },
];

function Sidebar({ open, onClose }) {
  const { user, school, logout, trialDays } = useAuth();
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const navigate = useNavigate();
  const groups =
    user?.role === 'teacher'
      ? teacherGroups
      : user?.role === 'adminStaff'
        ? officeGroups
        : adminGroups;
  const sub = school?.subscription;
  const isTrial = sub?.status === 'trialing' && sub?.hasAccess;
  const hasAccess = sub?.hasAccess;

  const planTitle = isTrial
    ? 'Free trial'
    : hasAccess
      ? `${sub?.plan === 'scale' ? 'Scale' : 'Growth'} plan`
      : 'Subscription expired';
  const planDetail = isTrial
    ? `${sub?.trialDaysLeft ?? 0} days left`
    : hasAccess
      ? `Renews ${formatDate(sub?.currentPeriodEnd)}`
      : 'Renew to keep making changes';

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    navigator.serviceWorker.ready
      .then((registration) => registration.pushManager.getSubscription())
      .then((subscription) => setNotificationsEnabled(Boolean(subscription)))
      .catch((error) => console.error('[notifications] Could not inspect browser subscription:', error));
  }, []);

  async function handleToggleNotifications() {
    try {
      if (notificationsEnabled) {
        await disableWebPush();
        setNotificationsEnabled(false);
        toast.success('Background announcements are disabled on this browser.');
      } else {
        await enableWebPush();
        setNotificationsEnabled(true);
        toast.success('Background announcements are enabled on this browser.');
      }
    } catch (error) {
      if (notificationsEnabled) {
        navigator.serviceWorker.ready
          .then((registration) => registration.pushManager.getSubscription())
          .then((subscription) => setNotificationsEnabled(Boolean(subscription)))
          .catch((stateError) => {
            console.error(
              '[notifications] Could not refresh browser subscription state:',
              stateError
            );
          });
      }
      toast.error(error.message || 'Could not update background notifications.');
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
        />
      ) : null}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-brand-950 text-white transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(145,125,170,0.2),transparent_55%)]" />

        <div className="relative flex items-center justify-between px-5 pb-2 pt-5">
          <NavLink to={user?.role === 'adminStaff' ? '/fees' : '/dashboard'} onClick={onClose}>
            <Logo light />
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mx-4 mt-3 rounded-xl border border-white/10 bg-white/[0.055] px-3.5 py-3">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-brand-200/60">
            Your school
          </p>
          <p className="mt-1 truncate text-[13px] font-semibold leading-5 text-white">
            {school?.name || 'Kosowe'}
          </p>
          {school?.motto ? (
            <p className="mt-0.5 truncate text-[10.5px] italic text-brand-100/45">{school.motto}</p>
          ) : null}
        </div>

        <nav className="relative mt-5 flex-1 space-y-5 overflow-y-auto px-3 pb-4 no-scrollbar">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[9.5px] font-bold uppercase tracking-[0.16em] text-white/30">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition',
                        isActive
                          ? 'bg-white/[0.11] text-white shadow-sm'
                          : 'text-white/55 hover:bg-white/[0.055] hover:text-white/90'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon
                          className={cn(
                            'h-[17px] w-[17px] transition',
                            isActive ? 'text-brand-200' : 'text-white/40 group-hover:text-white/70'
                          )}
                        />
                        <span>{item.label}</span>
                        {item.label === 'Subscription' && !hasAccess ? (
                          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-rose-400" />
                        ) : null}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="relative mx-3 mb-2 rounded-xl border border-white/10 bg-white/[0.055] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-white/90">{planTitle}</p>
            {hasAccess ? (
              <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-violet-300/80">
                <span className="h-1 w-1 rounded-full bg-violet-300" /> Active
              </span>
            ) : (
              <span className="text-[9px] font-bold uppercase tracking-wider text-rose-300">
                Action needed
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[10.5px] text-white/40">{planDetail}</p>
          {isTrial ? (
            <ProgressBar
              value={Math.min(
                100,
                ((sub?.trialDaysLeft || 0) / (sub?.trialDurationDays || trialDays)) * 100
              )}
              className="mt-3 h-1 bg-white/10"
              barClassName="bg-amber-400"
            />
          ) : null}
          {user?.role === 'admin' ? (
            <NavLink
              to="/billing"
              onClick={onClose}
              className="mt-3 flex items-center justify-between rounded-lg bg-white/[0.08] px-2.5 py-2 text-[10.5px] font-semibold text-white/80 transition hover:bg-white/[0.13] hover:text-white"
            >
              {hasAccess ? 'Manage subscription' : 'Renew subscription'}
              <span aria-hidden="true">→</span>
            </NavLink>
          ) : null}
        </div>

        <div className="relative border-t border-white/10 px-4 pt-3">
          <button
            type="button"
            onClick={handleToggleNotifications}
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[11px] font-semibold text-white/65 transition hover:bg-white/10 hover:text-white"
          >
            <BellRing className="h-4 w-4 text-brand-200" />
            {notificationsEnabled ? 'Disable background notifications' : 'Enable background notifications'}
          </button>
        </div>

        <div className="relative flex items-center gap-2.5 px-4 py-3.5">
          <Avatar
            firstName={user?.firstName}
            lastName={user?.lastName}
            size="sm"
            className="ring-white/10"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12.5px] font-semibold text-white">
              {user?.firstName} {user?.lastName}
            </p>
            <p className="truncate text-[10px] capitalize text-white/40">
              {user?.role === 'admin'
                ? 'School administrator'
                : user?.role === 'adminStaff'
                  ? 'Administrative staff'
                  : user?.role}
            </p>
          </div>
          <ThemeToggle
            compact
            className="text-white/40 hover:bg-white/10 hover:text-white"
          />
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-2 text-white/40 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>
    </>
  );
}

export function AppLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, school, refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handler = (event) => {
      refreshMe().catch(() => {});
      toast.error(event.detail?.message || 'Renew your subscription to make changes.');
    };
    window.addEventListener('kosowe:subscription-required', handler);
    return () => window.removeEventListener('kosowe:subscription-required', handler);
  }, [refreshMe]);

  useEffect(() => {
    if (!user?.id || !school?.id) return undefined;
    const socketOrigin = new URL(API_BASE_URL, window.location.origin).origin;
    const socket = io(socketOrigin, {
      path: '/api/socket.io',
      auth: { token: getAccessToken() },
    });
    socket.io.on('reconnect_attempt', () => {
      socket.auth.token = getAccessToken();
    });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') socket.connect();
      else socket.disconnect();
    };
    socket.on('announcement:changed', () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    });
    socket.on('announcement:notification', (announcement) => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      if (announcement.authorId === user.id) return;
      toast.info(`New announcement: ${announcement.title}`, {
        description: announcement.body,
        duration: 7000,
      });
      playAnnouncementSound();
    });
    document.addEventListener('visibilitychange', handleVisibility);
    handleVisibility();

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      socket.disconnect();
    };
  }, [queryClient, school?.id, user?.id]);

  const hasAccess = school?.subscription?.hasAccess;
  const canManageBilling = user?.role === 'admin';
  const isBillingRoute = ['/billing', '/billing/verify'].includes(location.pathname);

  return (
    <div className="min-h-screen">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 shadow-sm"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2">
          <LogoMark className="h-8 w-8" />
          <div className="leading-tight">
            <p className="text-sm font-extrabold text-slate-900">Kosowe</p>
            <p className="max-w-[150px] truncate text-[10px] text-slate-500">{school?.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <ThemeToggle compact className="text-slate-500 hover:bg-slate-100" />
          <Avatar firstName={user?.firstName} lastName={user?.lastName} size="sm" />
        </div>
      </header>

      <main className="lg:pl-[272px]">
        <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {!hasAccess && !isBillingRoute ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 px-6 py-10 text-center text-sm text-rose-800">
              <div>
                <p className="text-lg font-semibold">Your subscription has ended.</p>
                <p className="mt-2 max-w-md text-[13px] leading-5 text-rose-700/80">
                  Access to your school data and features is paused until the school renews.
                  {canManageBilling ? '' : ' Ask your school administrator to renew.'}
                </p>
              </div>
              {canManageBilling ? (
                <NavLink
                  to="/billing"
                  className="mt-5 inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-rose-800"
                >
                  Renew now <BookOpenCheck className="h-3.5 w-3.5" />
                </NavLink>
              ) : null}
            </div>
          ) : (
            <Outlet />
          )}
        </div>
      </main>
    </div>
  );
}
