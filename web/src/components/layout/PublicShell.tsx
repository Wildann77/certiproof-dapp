import { ArrowUpRight, Code2, Globe, Menu, ShieldCheck, Terminal } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { BrandMark } from '@/components/layout/BrandMark'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

export interface PublicShellProps {
  readonly children: ReactNode
  readonly portalHref?: string
  readonly networkLabel?: string
  readonly networkStatus?: 'connected' | 'offline' | 'demo'
  readonly explorerUrl?: string
  readonly fullBleed?: boolean
  readonly className?: string
}

const PUBLIC_NAV_LINKS = [
  { label: 'Verifikasi', href: '#workbench' },
  { label: 'Cara Kerja', href: '#cara-kerja' },
  { label: 'Arsitektur', href: '#arsitektur' },
  { label: 'Keamanan', href: '#keamanan' },
] as const

const TECH_BADGES = [
  { label: 'Solidity ^0.8.28', icon: Code2 },
  { label: 'Ethereum EVM · UUPS', icon: Globe },
  { label: 'Web Crypto SHA-256', icon: Terminal },
] as const

/**
 * Wallet-free Cryptographic Editorial shell with floating translucent pill navbar,
 * dark/light theme toggle, and Web3 dark footer.
 */
export function PublicShell({
  children,
  portalHref = '/issuer',
  networkLabel,
  networkStatus = 'connected',
  explorerUrl,
  fullBleed = false,
  className,
}: PublicShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const statusDotClass =
    networkStatus === 'offline'
      ? 'bg-error shadow-[0_0_8px_var(--error)]'
      : networkStatus === 'demo'
        ? 'bg-warning shadow-[0_0_8px_var(--warning)]'
        : 'bg-emerald shadow-[0_0_10px_var(--emerald-glow)]'

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-canvas text-ink">
      <div className="sticky top-0 z-40 px-3 pt-4 sm:px-6">
        <header className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 rounded-full border border-border/85 bg-canvas/80 px-4 py-2.5 text-ink shadow-[0_10px_32px_rgba(0,0,0,0.16)] backdrop-blur-md dark:border-neutral-800 dark:bg-[#0e0d0c]/75 sm:gap-4 sm:px-6 sm:py-3">
          <div className="flex shrink-0 items-center gap-3">
            <BrandMark href="/" />
          </div>

          <nav aria-label="Seksi halaman" className="hidden items-center gap-3.5 md:flex lg:gap-6">
            {PUBLIC_NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-xs font-medium whitespace-nowrap text-muted-ink transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30 lg:text-sm"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <nav aria-label="Navigasi publik" className="flex items-center gap-1.5 sm:gap-2.5">
            {networkLabel && (
              <span
                data-testid="public-network-pill"
                className="hidden items-center gap-2 rounded-full border border-border bg-surface-soft/85 px-3 py-1.5 text-xs font-medium text-ink xl:inline-flex"
              >
                <span className={cn('size-2 rounded-full', statusDotClass)} aria-hidden="true" />
                <span className="whitespace-nowrap">{networkLabel}</span>
              </span>
            )}

            <ThemeToggle />

            <Button
              asChild
              size="default"
              className="rounded-full px-3.5 text-xs sm:px-4 lg:px-5 lg:text-sm"
            >
              <a href={portalHref}>
                <span className="sm:hidden">Portal</span>
                <span className="hidden sm:inline lg:hidden">Portal Issuer</span>
                <span className="hidden lg:inline">Buka Portal Issuer</span>
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            </Button>

            <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="rounded-full md:hidden"
                  aria-label="Buka menu navigasi"
                >
                  <Menu className="size-4" aria-hidden="true" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="border-border bg-canvas text-ink">
                <SheetHeader>
                  <SheetTitle>Navigasi CertiProof</SheetTitle>
                  <SheetDescription>
                    Loncat ke bagian verifikasi, arsitektur, atau jaminan keamanan lokal.
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-6 flex flex-col gap-2">
                  {networkLabel && (
                    <div className="mb-2 flex items-center gap-2 rounded-lg border border-border bg-surface-soft px-3.5 py-2.5 text-xs font-medium text-ink">
                      <span
                        className={cn('size-2 rounded-full', statusDotClass)}
                        aria-hidden="true"
                      />
                      <span>{networkLabel}</span>
                    </div>
                  )}
                  {PUBLIC_NAV_LINKS.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink"
                    >
                      {item.label}
                    </a>
                  ))}
                  <div className="mt-3 border-t border-border pt-4">
                    <Button asChild className="w-full rounded-full">
                      <a href={portalHref}>
                        <span>Buka Portal Issuer</span>
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                      </a>
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </nav>
        </header>
      </div>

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

      <footer
        id="keamanan"
        className="scroll-mt-24 border-t border-border bg-surface-dark px-4 py-14 text-on-dark-soft sm:px-6"
      >
        <div className="mx-auto flex max-w-[1200px] flex-col gap-10">
          <div className="flex flex-col justify-between gap-8 border-b border-surface-dark-elevated pb-10 lg:flex-row lg:items-start">
            <div className="flex flex-col gap-4">
              <BrandMark href={null} tone="on-dark" />
              <p className="max-w-[48ch] text-sm leading-relaxed text-on-dark-soft">
                Verifikasi dokumen dilakukan lokal di browser melalui SHA-256 tanpa unggah file dan
                tanpa akun atau Wallet. Data sertifikat tersimpan permanen pada Smart Contract UUPS.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {TECH_BADGES.map((badge) => {
                  const Icon = badge.icon
                  return (
                    <span
                      key={badge.label}
                      className="inline-flex items-center gap-1.5 rounded-full border border-surface-dark-elevated bg-surface-dark-soft px-3 py-1 font-mono text-xs text-on-dark"
                    >
                      <Icon className="size-3.5 text-coral" aria-hidden="true" />
                      <span>{badge.label}</span>
                    </span>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
              <div className="flex flex-col gap-2.5">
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

              <div className="flex flex-col gap-2.5">
                <p className="text-xs font-medium tracking-[0.08em] text-on-dark uppercase">
                  Operasional
                </p>
                <a href={portalHref} className="transition-colors hover:text-on-dark">
                  Portal Issuer
                </a>
                <a href="#cara-kerja" className="transition-colors hover:text-on-dark">
                  Cara Kerja
                </a>
              </div>

              <div className="flex flex-col gap-2.5">
                <p className="text-xs font-medium tracking-[0.08em] text-on-dark uppercase">
                  Transparansi
                </p>
                <a href="#arsitektur" className="transition-colors hover:text-on-dark">
                  Kontrak UUPS
                </a>
                {explorerUrl ? (
                  <a
                    href={explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition-colors hover:text-on-dark"
                  >
                    <span>Block Explorer</span>
                    <ArrowUpRight className="size-3.5 text-coral" aria-hidden="true" />
                  </a>
                ) : (
                  <a href="#keamanan" className="transition-colors hover:text-on-dark">
                    Standar Privasi
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-surface-dark-elevated bg-surface-dark-soft/75 p-4 text-xs leading-relaxed text-on-dark-soft sm:p-5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-dark-success"
                aria-hidden="true"
              />
              <p>
                <strong className="font-medium text-on-dark">
                  Disclaimer Layanan &amp; Blockchain:
                </strong>{' '}
                CertiProof mengevaluasi kecocokan digest SHA-256 dan status catatan pada jaringan
                EVM Testnet secara read-only. Status{' '}
                <span className="font-mono text-dark-success">VALID</span> membuktikan catatan
                terdaftar on-chain dan belum dicabut, namun tidak menggantikan verifikasi hukum atau
                akreditasi institusi di dunia nyata.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs">
              <span className="size-2 rounded-full bg-dark-success" aria-hidden="true" />
              <span>Zero-Upload Web Crypto SHA-256 · ERC1967Proxy</span>
            </div>
            <p className="text-xs tracking-[0.01em] text-on-dark-soft">
              CertiProof · Decentralized Certificate Registry
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
