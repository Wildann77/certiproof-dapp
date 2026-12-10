import { cn } from '@/lib/utils'

export interface BrandMarkProps {
  readonly href?: string
  readonly subtitle?: string
  readonly className?: string
}

/**
 * Radial-seal CertiProof emblem paired with the Newsreader editorial wordmark (weight <= 500).
 */
export function BrandMark({ href = '/', subtitle, className }: BrandMarkProps) {
  return (
    <a
      href={href}
      aria-label="CertiProof Beranda"
      className={cn(
        'inline-flex min-h-11 items-center gap-3 rounded-md px-1 py-1 text-ink transition-colors hover:text-primary-active focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25',
        className,
      )}
    >
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="size-8 shrink-0"
      >
        <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="1.75" />
        <circle
          cx="16"
          cy="16"
          r="9.5"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeDasharray="3 2.5"
        />
        <circle cx="16" cy="16" r="3.5" className="fill-accent" />
      </svg>

      <span className="flex flex-col leading-none">
        <span className="font-display text-[22px] font-medium tracking-[-0.015em] text-ink">
          CertiProof
        </span>
        {subtitle && (
          <span className="mt-0.5 text-[11px] font-semibold tracking-[0.08em] text-muted-ink uppercase">
            {subtitle}
          </span>
        )}
      </span>
    </a>
  )
}
