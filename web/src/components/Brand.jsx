import { cn } from '../lib/utils.js';

export function LogoMark({ className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-sm ring-1 ring-white/10',
        className || 'h-9 w-9'
      )}
    >
      <svg viewBox="0 0 64 64" className="h-[62%] w-[62%]" aria-hidden="true">
        <path
          d="M16 12h11v20.5L43.5 12H57L31.5 34 57 52H44L27 35.5V52H16V12z"
          fill="currentColor"
        />
        <circle cx="50" cy="16" r="5" fill="#f2b84b" />
      </svg>
    </span>
  );
}

export function Logo({ light = false, compact = false, className }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark className="h-9 w-9" />
      {!compact ? (
        <div className="leading-none">
          <span
            className={cn(
              'text-[19px] font-extrabold tracking-tight',
              light ? 'text-white' : 'text-slate-900'
            )}
          >
            Kosowe
          </span>
          <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-amber-400 align-super" />
        </div>
      ) : null}
    </div>
  );
}
