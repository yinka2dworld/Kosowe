import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext.jsx';
import { AuthShell } from '../components/AuthShell.jsx';
import { GoogleButton } from '../components/GoogleButton.jsx';
import { Button, Field, Input } from '../components/ui.jsx';
import { getErrorMessage } from '../lib/api.js';

export default function Register() {
  const { register, registerWithGoogle, google, trialDays, trialTerms, trialSessions } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    schoolName: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const trialBenefits = [
    `All modules unlocked for ${trialSessions} full session${
      trialSessions === 1 ? '' : 's'
    } (${trialTerms} term${trialTerms === 1 ? '' : 's'}, ${trialDays} days)`,
    'No card required to start',
    'Keep your data when you subscribe',
  ];

  function update(field) {
    return (event) => setForm((previous) => ({ ...previous, [field]: event.target.value }));
  }

  async function handleGoogle(credential) {
    if (!agreed) {
      setError('Please accept the terms to continue.');
      return;
    }
    if (!form.schoolName.trim() || !form.phone.trim()) {
      setError('Enter your school name and school phone before continuing with Google.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await registerWithGoogle(credential, {
        schoolName: form.schoolName.trim(),
        phone: form.phone.trim(),
        firstName: form.firstName.trim() || undefined,
        lastName: form.lastName.trim() || undefined,
      });
      toast.success(
        `Welcome to Kosowe by RainIO Technologies Limited! Your ${trialSessions}-session (${trialTerms}-term) free trial has started.`
      );
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!agreed) {
      setError('Please accept the terms to continue.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await register({ ...form, email: form.email.trim() });
      toast.success(
        `Welcome to Kosowe by RainIO Technologies Limited! Your ${trialSessions}-session (${trialTerms}-term) free trial has started.`
      );
      navigate('/dashboard', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthShell>
      <div className="mb-6">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-700">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
          Free trial · no card required
        </p>
        <h2 className="mt-2 font-display text-[33px] font-bold leading-tight tracking-tight text-brand-950">
          Set up your school account
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Create your admin account and start running your school on Kosowe today.
        </p>
      </div>

      <div className="mb-6 grid gap-1.5 rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3">
        {trialBenefits.map((benefit) => (
          <div key={benefit} className="flex items-start gap-2 text-[12px] leading-5 text-slate-600">
            <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700">
              <Check className="h-2.5 w-2.5" strokeWidth={3} />
            </span>
            {benefit}
          </div>
        ))}
      </div>

      {error ? (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] leading-5 text-rose-700">
          {error}
        </div>
      ) : null}

      {google?.enabled ? (
        <div className="mb-6">
          <GoogleButton
            onCredential={handleGoogle}
            text="signup_with"
            disabled={
              submitting || !agreed || !form.schoolName.trim() || !form.phone.trim()
            }
          />
          <p className="mt-2 text-center text-[11px] leading-4 text-slate-400">
            Uses your Google name and email. Fill in the school details below and accept the
            terms first.
          </p>
          <div className="my-5 flex items-center gap-3">
            <span className="h-px flex-1 bg-slate-200" />
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
              or create an account with email
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="School name" htmlFor="schoolName" className="sm:col-span-2" required>
            <Input
              id="schoolName"
              required
              placeholder="Enter school name"
              value={form.schoolName}
              onChange={update('schoolName')}
            />
          </Field>

          <Field label="School phone" htmlFor="phone" className="sm:col-span-2" required>
            <Input
              id="phone"
              required
              placeholder="Enter school phone"
              value={form.phone}
              onChange={update('phone')}
            />
          </Field>

          <Field label="First name" htmlFor="firstName" required>
            <Input
              id="firstName"
              required
              autoComplete="given-name"
              placeholder="Enter first name"
              value={form.firstName}
              onChange={update('firstName')}
            />
          </Field>

          <Field label="Last name" htmlFor="lastName" required>
            <Input
              id="lastName"
              required
              autoComplete="family-name"
              placeholder="Enter last name"
              value={form.lastName}
              onChange={update('lastName')}
            />
          </Field>

          <Field
            label="Email address"
            htmlFor="email"
            className="sm:col-span-2"
            hint="Used to sign in and as the school contact email."
            required
          >
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              placeholder="Enter email address"
              value={form.email}
              onChange={update('email')}
            />
          </Field>

          <Field
            label="Admin password"
            htmlFor="password"
            className="sm:col-span-2"
            hint="At least 8 characters. Share login details only with trusted staff."
            required
          >
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                className="pr-10"
                placeholder="Create a secure password"
                value={form.password}
                onChange={update('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </Field>
        </div>

        <label className="flex items-start gap-2.5 text-[12px] leading-5 text-slate-600">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-200"
          />
          <span>
            I agree to Kosowe’s terms of service and privacy policy (Kosowe is a product of RainIO
            Technologies Limited), and I confirm I am authorised to create an account for this
            school.
          </span>
        </label>

        <Button type="submit" size="lg" className="w-full" loading={submitting}>
          Create my school account <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-6 text-center text-[13px] text-slate-500">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-brand-700 hover:text-brand-800">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
