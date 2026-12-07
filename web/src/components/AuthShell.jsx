import { BarChart3, CalendarCheck2, CreditCard, ShieldCheck, Users } from 'lucide-react';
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
  const { trialDays } = useAuth();

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-950 px-10 py-9 text-white lg:flex lg:flex-col xl:px-14">
        <div className="absolute inset-0 auth-pattern opacity-60" />
        <div className="absolute inset-0 auth-glow" />
        <div className="relative z-10 flex flex-1 flex-col">
          <Logo light />

          <div className="my-auto max-w-lg py-14">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-brand-100 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              Built for Nigerian schools
            </div>
            <h1 className="text-[40px] font-extrabold leading-[1.12] tracking-tight xl:text-[46px]">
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
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.07] text-brand-200">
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
              <p className="text-lg font-extrabold">{trialDays} days</p>
              <p className="text-[11px] text-brand-100/60">free to get started</p>
            </div>
            <div>
              <p className="text-lg font-extrabold">3 terms</p>
              <p className="text-[11px] text-brand-100/60">Nigerian calendar</p>
            </div>
            <div>
              <p className="flex items-center gap-1.5 text-lg font-extrabold">
                <ShieldCheck className="h-4 w-4 text-amber-400" /> Secure
              </p>
              <p className="text-[11px] text-brand-100/60">schools stay isolated</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="relative flex min-h-screen flex-col bg-[#faf9fc]">
        <div className="flex items-center justify-between px-5 py-5 sm:px-8 lg:hidden">
          <Logo />
          <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
            <CalendarCheck2 className="h-3.5 w-3.5 text-brand-600" />
            {trialDays}-day free trial
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 py-6 sm:px-8 sm:py-10">
          <div className="w-full max-w-[430px] animate-slide-up">{children}</div>
        </div>
        <footer className="px-6 py-5 text-center text-[11px] text-slate-400 sm:text-left sm:pl-10">
          © {new Date().getFullYear()} Kosowe. Built for schools that care about the details.
        </footer>
      </main>
    </div>
  );
}
