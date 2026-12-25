import { cn } from '../lib/utils.js';

export function LogoMark({ className }) {
  return (
    <span
      className={cn(
        'relative inline-flex items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-600 via-brand-800 to-brand-950 text-[#fdfbf3] shadow-sm ring-1 ring-white/15',
        className || 'h-9 w-9'
      )}
    >
      <svg viewBox="0 0 64 64" className="h-[68%] w-[68%]" aria-hidden="true">
        <path
          d="M16 12h11v20.5L43.5 12H57L31.5 34 57 52H44L27 35.5V52H16V12z"
          fill="currentColor"
        />
        <circle cx="50" cy="16" r="5" fill="#f2b84b" />
      </svg>
      <span className="pointer-events-none absolute inset-x-2 bottom-1 h-[2px] rounded-full bg-[#f2b84b]/80" />
    </span>
  );
}

export function Logo({ light = false, compact = false, className }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark className="h-9 w-9" />
      {!compact ? (
        <div className="leading-none">
          <div className="flex items-baseline gap-1">
            <span
              className={cn(
                'font-display text-[22px] font-bold leading-none tracking-tight',
                light ? 'text-white' : 'text-brand-950'
              )}
            >
              Kosowe
            </span>
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />
          </div>
          <span
            className={cn(
              'mt-1 block text-[7.5px] font-bold uppercase tracking-[0.18em]',
              light ? 'text-brand-100/60' : 'text-slate-400'
            )}
          >
            By RainIO Technologies
          </span>
        </div>
      ) : null}
    </div>
  );
}
