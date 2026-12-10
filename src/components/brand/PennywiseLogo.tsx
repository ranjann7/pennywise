import { cn } from '@/lib/utils';

interface PennywiseLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export function PennywiseLogo({ size = 'md', showTagline = false, className }: PennywiseLogoProps) {
  const iconDims = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'relative flex items-center justify-center rounded-xl bg-slate-900 border border-teal-500/30 shadow-sm',
          iconDims
        )}
      >
        <svg viewBox="0 0 32 32" fill="none" className="h-5 w-5" aria-hidden="true">
          <path
            d="M10 7h7.5c3.59 0 6.5 2.462 6.5 5.5S21.09 18 17.5 18H13.5v7H10V7zm3.5 8h4c1.657 0 3-1.12 3-2.5S19.157 10 17.5 10h-4v5z"
            fill="#14b8a6"
          />
          <path
            d="M8 10.5h11M8 14h9"
            stroke="#f8fafc"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="23.5" cy="22.5" r="2.5" fill="#10b981" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className={cn('font-semibold tracking-tight text-text-primary', textClass)}>
          Penny<span className="text-accent">wise</span>
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[11px] font-medium text-text-muted">
            Know where every rupee goes
          </span>
        )}
      </div>
    </div>
  );
}

