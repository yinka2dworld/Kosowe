import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, LayoutDashboard, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Logo } from '../components/Brand.jsx';
import { Button } from '../components/ui.jsx';

export default function NotFound() {
  const { user } = useAuth();
  const home = user
    ? user.role === 'adminStaff'
      ? '/fees'
      : '/dashboard'
    : '/login';

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-brand-950 text-white">
      <div className="pointer-events-none absolute inset-0 auth-pattern opacity-40" />
      <div className="pointer-events-none absolute inset-0 auth-glow opacity-60" />
      <div className="pointer-events-none absolute -bottom-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl" />

      <header className="relative z-10 px-5 py-5 sm:px-10">
        <Link to={home}>
          <Logo light />
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-white/[0.07] text-brand-200">
          <Compass className="h-8 w-8" />
        </span>
        <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.2em] text-brand-200/60">
          Error 404
        </p>
        <h1 className="mt-2 text-[42px] font-extrabold leading-tight tracking-tight sm:text-5xl">
          This page has gone missing.
        </h1>
        <p className="mt-3 max-w-md text-[13px] leading-6 text-brand-100/60">
          The page you are looking for may have been moved, renamed or never existed. Let's get you
          back to where you belong.
        </p>

        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <Link to={home}>
            <Button className="w-full bg-white text-brand-900 hover:bg-brand-50 sm:w-auto">
              {user ? (
                <>
                  <LayoutDashboard className="h-4 w-4" /> Back to dashboard
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" /> Sign in
                </>
              )}
            </Button>
          </Link>
          <Link to="/">
            <Button
              variant="secondary"
              className="w-full border-white/15 bg-white/5 text-white hover:bg-white/10 sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" /> Go home
            </Button>
          </Link>
        </div>
      </main>

      <footer className="relative z-10 px-6 py-6 text-center text-[10.5px] text-brand-100/35">
        © {new Date().getFullYear()} Kosowe · The operating system for modern Nigerian schools
      </footer>
    </div>
  );
}
