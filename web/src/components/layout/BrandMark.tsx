import { cn } from '@/lib/utils'

export interface BrandMarkProps {
  readonly href?: string | null
  readonly subtitle?: string
  readonly tone?: 'default' | 'on-dark'
  readonly className?: string
}

/**
 * Radial cryptographic seal emblem paired with the Newsreader editorial wordmark (weight <= 500).
 */
export function BrandMark({ href = '/', subtitle, tone = 'default', className }: BrandMarkProps) {
  const isOnDark = tone === 'on-dark'

  const content = (
    <>
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="size-7 shrink-0"
      >
        <path
          d="M14 2.5V8.5M14 19.5V25.5M2.5 14H8.5M19.5 14H25.5M5.87 5.87L10.11 10.11M17.89 17.89L22.13 22.13M22.13 5.87L17.89 10.11M10.11 17.89L5.87 22.13"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="14" cy="14" r="3.2" className="fill-coral" />
      </svg>

      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display text-[22px] font-normal tracking-[-0.02em]',
            isOnDark ? 'text-on-dark' : 'text-ink',
          )}
        >
          CertiProof
        </span>
        {subtitle && (
          <span
            className={cn(
              'mt-0.5 text-[11px] font-medium tracking-[0.08em] uppercase',
              isOnDark ? 'text-on-dark-soft' : 'text-muted-ink',
            )}
          >
            {subtitle}
          </span>
        )}
      </span>
    </>
  )

  if (!href) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-3 px-1 py-1',
          isOnDark ? 'text-on-dark' : 'text-ink',
          className,
        )}
      >
        {content}
      </span>
    )
  }

  return (
    <a
      href={href}
      className={cn(
        'inline-flex min-h-11 items-center gap-3 rounded-md px-1 py-1 transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30',
        isOnDark ? 'text-on-dark hover:text-coral' : 'text-ink hover:text-accent',
        className,
      )}
    >
      {content} <span className="sr-only">Beranda</span>
    </a>
  )
}
