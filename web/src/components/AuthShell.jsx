import { BarChart3, CalendarCheck2, CreditCard, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { Logo } from './Brand.jsx';

const highlights = [
  {
    icon: Users,
    title: 'Every child, accounted for',
    text: 'Admissions, profiles, guardians and attendance in one place.',
  },
  {
    icon: BarChart3,
    title: 'Results without the spreadsheets',
    text: 'WAEC-style grading, report cards and class positions computed for you.',
  },
  {
    icon: CreditCard,
    title: 'Fees and subscriptions, simplified',
    text: 'Track outstanding fees and manage your Kosowe plan with Paystack.',
  },
];

export function AuthShell({ children }) {
  const { trialDays, trialTerms, trialSessions } = useAuth();
  const sessionLabel = `${trialSessions} session${trialSessions === 1 ? '' : 's'}`;
  const termLabel = `${trialTerms} term${trialTerms === 1 ? '' : 's'}`;

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="chalk-panel relative hidden overflow-hidden px-10 py-9 text-white lg:flex lg:flex-col xl:px-14">
        <div className="absolute inset-0 auth-pattern opacity-50" />
        <div className="absolute inset-0 auth-glow" />
        <div className="relative z-10 flex flex-1 flex-col">
          <Logo light />

          <div className="my-auto max-w-lg py-14">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-amber-100 backdrop-blur">
              <GraduationCap className="h-3.5 w-3.5 text-amber-300" />
              Built for Nigerian schools
            </div>
            <h1 className="font-display text-[42px] font-bold leading-[1.08] tracking-tight xl:text-[50px]">
              Run your school
              <br />
              with clarity.
            </h1>
            <p className="mt-5 max-w-md text-[15px] leading-7 text-brand-100/80">
              Kosowe brings admissions, attendance, results, fees and school communication into one
              calm, reliable platform — so your team can focus on teaching.
            </p>

            <div className="mt-10 space-y-4">
              {highlights.map((item) => (
                <div key={item.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.07] text-amber-200">
                    <item.icon className="h-4.5 w-4.5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-[13px] leading-5 text-brand-100/65">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-3 border-t border-white/10 pt-6">
            <div>
              <p className="font-display text-xl font-bold text-amber-300">{sessionLabel}</p>
              <p className="mt-0.5 text-[11px] text-brand-100/60">
                free · {termLabel} ({trialDays} days)
              </p>
            </div>
            <div>
              <p className="font-display text-xl font-bold">{termLabel}</p>
              <p className="mt-0.5 text-[11px] text-brand-100/60">Nigerian school calendar</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 font-display text-xl font-bold">
                <ShieldCheck className="h-4 w-4 text-amber-400" /> Secure
              </p>
              <p className="mt-0.5 text-[11px] text-brand-100/60">schools stay isolated</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="paper-sheet relative flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:hidden">
          <Logo />
          <div className="flex items-center gap-1.5 rounded-full border border-brand-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 shadow-sm">
            <CalendarCheck2 className="h-3.5 w-3.5 text-brand-600" />
            {sessionLabel} free trial
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-6 sm:px-8 sm:py-10">
          <div className="w-full max-w-[430px] animate-slide-up">{children}</div>
        </div>
        <footer className="px-6 py-5 text-center text-[11px] leading-5 text-slate-500 sm:text-left sm:pl-10">
          © {new Date().getFullYear()} Kosowe · A product of RainIO Technologies Limited
          <span className="block text-slate-400">
            Built for schools that care about the details.
          </span>
        </footer>
      </main>
    </div>
  );
}
