import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { AuthShell } from '../components/AuthShell.jsx';
import { GoogleButton } from '../components/GoogleButton.jsx';
import { Button, Field, Input } from '../components/ui.jsx';
import { getErrorMessage } from '../lib/api.js';

export default function Login() {
  const { login, loginWithGoogle, google, trialSessions, trialTerms } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleGoogle(credential) {
    setError('');
    setSubmitting(true);
    try {
      const data = await loginWithGoogle(credential);
      const home = data?.user?.role === 'adminStaff' ? '/fees' : '/dashboard';
      navigate(location.state?.from || home, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(form.email.trim(), form.password);
      const home = data?.user?.role === 'adminStaff' ? '/fees' : '/dashboard';
      navigate(location.state?.from || home, { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <div className="mb-8">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
          Welcome back
        </p>
        <h2 className="mt-2 font-display text-[33px] font-bold leading-tight tracking-tight text-brand-950">
          Sign in to your school
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Use the email address linked to your Kosowe account.
        </p>
      </div>

      {location.search.includes('expired') ? (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          Your session expired. Please sign in again.
        </div>
      ) : null}

      {error ? (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] leading-5 text-rose-700">
          {error}
        </div>
      ) : null}

      {google?.enabled ? (
        <div className="mb-6">
          <GoogleButton onCredential={handleGoogle} disabled={submitting} />
          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              or use your email
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email address" htmlFor="email" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              className="pl-10"
              placeholder="Enter email address"
              value={form.email}
              onChange={update('email')}
            />
          </div>
        </Field>

        <Field label="Password" htmlFor="password" required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              className="px-10"
              placeholder="Enter your password"
              value={form.password}
              onChange={update('password')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <p className="pb-1 text-[12.5px] font-semibold text-slate-400">
          Forgot password? Contact your school admin.
        </p>

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Sign in <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-7 text-center text-[13px] text-slate-500">
        New to Kosowe?{' '}
        <Link to="/register" className="font-bold text-brand-700 hover:text-brand-800">
          Start your {trialSessions}-session ({trialTerms}-term) free trial
        </Link>
      </p>
    </AuthShell>
  );
}
