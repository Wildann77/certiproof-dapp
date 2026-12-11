import { ArrowUpRight, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { BrandMark } from '@/components/layout/BrandMark'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export interface PublicShellProps {
  readonly children: ReactNode
  readonly portalHref?: string
  readonly networkLabel?: string
  readonly fullBleed?: boolean
  readonly className?: string
}

const PUBLIC_NAV_LINKS = [
  { label: 'Verifikasi', href: '#workbench' },
  { label: 'Cara Kerja', href: '#cara-kerja' },
  { label: 'Arsitektur', href: '#arsitektur' },
] as const

/**
 * Wallet-free Claude-inspired editorial shell with 1200px header, theme toggle, and dark footer.
 */
export function PublicShell({
  children,
  portalHref = '/issuer',
  networkLabel,
  fullBleed = false,
  className,
}: PublicShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-40 min-h-16 border-b border-border bg-canvas text-ink">
        <div className="mx-auto flex min-h-16 max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:gap-4 sm:px-6">
          <div className="flex items-center gap-5 lg:gap-8">
            <BrandMark href="/" />

            <nav aria-label="Seksi halaman" className="hidden items-center gap-4 md:flex lg:gap-6">
              {PUBLIC_NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-sm font-medium text-muted-ink transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>

          <nav aria-label="Navigasi publik" className="flex items-center gap-2.5 sm:gap-3">
            {networkLabel && (
              <span className="hidden items-center gap-1.5 rounded-full border border-border bg-surface-soft px-3 py-1 text-xs font-medium text-muted-ink sm:inline-flex">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                {networkLabel}
              </span>
            )}

            <ThemeToggle />

            <Button asChild variant="outline" size="default" className="px-3.5 lg:px-5">
              <a href={portalHref}>
                <span>
                  Portal <span className="hidden lg:inline">Issuer / Admin</span>
                </span>
                <ArrowUpRight className="size-4 text-accent" aria-hidden="true" />
              </a>
            </Button>
          </nav>
        </div>
      </header>

      <main
        className={cn(
          fullBleed
            ? 'w-full flex-1'
            : 'mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 sm:py-12',
          className,
        )}
      >
        {children}
      </main>

      <footer className="border-t border-border bg-surface-dark px-4 py-12 text-on-dark-soft sm:px-6">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8">
          <div className="flex flex-col justify-between gap-6 border-b border-surface-dark-elevated pb-8 md:flex-row md:items-start">
            <div className="flex flex-col gap-3">
              <BrandMark href={null} tone="on-dark" />
              <p className="max-w-[52ch] text-sm leading-relaxed text-on-dark-soft">
                Verifikasi dokumen dilakukan lokal di browser melalui SHA-256 tanpa unggah file dan
                tanpa akun atau Wallet.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium tracking-[0.08em] text-on-dark uppercase">
                  Verifikasi
                </p>
                <a href="#workbench" className="transition-colors hover:text-on-dark">
                  Unggah File
                </a>
                <a href="/verify?tab=id" className="transition-colors hover:text-on-dark">
                  Certificate ID / QR
                </a>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium tracking-[0.08em] text-on-dark uppercase">
                  Operasional
                </p>
                <a href={portalHref} className="transition-colors hover:text-on-dark">
                  Portal Issuer
                </a>
                <a href="/admin" className="transition-colors hover:text-on-dark">
                  Super Admin
                </a>
              </div>

              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium tracking-[0.08em] text-on-dark uppercase">
                  Fondasi
                </p>
                <a href="#cara-kerja" className="transition-colors hover:text-on-dark">
                  Cara Kerja
                </a>
                <a href="#arsitektur" className="transition-colors hover:text-on-dark">
                  Kontrak UUPS
                </a>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs">
              <ShieldCheck className="size-4 shrink-0 text-coral" aria-hidden="true" />
              <span>Zero-Upload Web Crypto SHA-256 · ERC1967Proxy</span>
            </div>
            <p className="text-xs tracking-[0.01em] text-on-dark-soft">
              CertiProof · EVM Testnet Prototype
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
