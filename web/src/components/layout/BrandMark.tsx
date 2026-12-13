import { cn } from '@/lib/utils'

export interface BrandMarkProps {
  readonly href?: string | null
  readonly subtitle?: string
  readonly tone?: 'default' | 'on-dark'
  readonly className?: string
}

/**
 * Hexagonal coral asterisk emblem paired with the Newsreader editorial wordmark (weight <= 500).
 */
export function BrandMark({ href = '/', subtitle, tone = 'default', className }: BrandMarkProps) {
  const isOnDark = tone === 'on-dark'

  const content = (
    <>
      <img
        src="/images/certiproof-logo.png"
        alt=""
        width={30}
        height={30}
        aria-hidden="true"
        decoding="async"
        className="size-7.5 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(217,106,67,0.35)]"
      />

      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display text-[22px] font-normal tracking-[-0.02em]',
            isOnDark
              ? 'text-on-dark drop-shadow-[0_0_12px_rgba(250,249,245,0.16)]'
              : 'text-ink dark:drop-shadow-[0_0_12px_rgba(250,249,245,0.16)]',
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
          'inline-flex items-center gap-2.5 px-1 py-1',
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
        'inline-flex min-h-11 items-center gap-2.5 rounded-md px-1 py-1 transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30',
        isOnDark ? 'text-on-dark hover:text-coral' : 'text-ink hover:text-accent',
        className,
      )}
    >
      {content} <span className="sr-only">Beranda</span>
    </a>
  )
}
