import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { BrandMark } from '@/components/layout/BrandMark'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface PublicShellProps {
  readonly children: ReactNode
  readonly portalHref?: string
  readonly networkLabel?: string
  readonly className?: string
}

/**
 * Wallet-free public verification shell with 64px editorial header and dark cryptographic footer.
 */
export function PublicShell({
  children,
  portalHref = '/issuer',
  networkLabel,
  className,
}: PublicShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="h-16 border-b border-border bg-canvas text-ink">
        <div className="mx-auto flex h-full max-w-[960px] items-center justify-between gap-4 px-4 sm:px-6">
          <BrandMark href="/" />

          <nav aria-label="Navigasi publik" className="flex items-center gap-3">
            {networkLabel && (
              <span className="hidden items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted-ink sm:inline-flex">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                {networkLabel}
              </span>
            )}
            <Button asChild variant="outline" size="default">
              <a href={portalHref}>
                <span>Portal Issuer / Admin</span>
                <ArrowUpRight className="size-4 text-primary" aria-hidden="true" />
              </a>
            </Button>
          </nav>
        </div>
      </header>

      <main
        className={cn('mx-auto w-full max-w-[960px] flex-1 px-4 py-6 sm:px-6 sm:py-8', className)}
      >
        {children}
      </main>

      <footer className="bg-surface-dark px-6 py-8 text-on-dark-soft">
        <div className="mx-auto flex max-w-[960px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
            <p className="max-w-[68ch] text-sm leading-relaxed text-on-dark-soft">
              Verifikasi dokumen dilakukan lokal di browser melalui SHA-256 tanpa unggah file dan
              tanpa akun atau Wallet.
            </p>
          </div>
          <p className="text-xs tracking-[0.01em] text-on-dark-soft">
            CertiProof · EVM Testnet Prototype
          </p>
        </div>
      </footer>
    </div>
  )
}
