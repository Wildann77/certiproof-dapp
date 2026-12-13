import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  History,
  KeyRound,
  LogOut,
  type LucideIcon,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { BrandMark } from '@/components/layout/BrandMark'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import type { Address, SupportedChainId } from '@/lib/gateway'
import { cn } from '@/lib/utils'

export type PortalNavId = 'issue' | 'history' | 'admin-issuers' | 'admin-ownership' | 'admin-audit'

export interface PortalWalletConnector {
  readonly id: string
  readonly name: string
}

export interface PortalShellProps {
  readonly children: ReactNode
  readonly activeNav?: PortalNavId
  readonly isConnected?: boolean
  readonly connectedAddress?: Address | null
  readonly activeChainId?: number | null
  readonly targetChainId?: SupportedChainId
  readonly isOwner?: boolean
  readonly isIssuer?: boolean
  readonly isPendingOwner?: boolean
  readonly connectors?: readonly PortalWalletConnector[]
  readonly isConnecting?: boolean
  readonly isSwitchingNetwork?: boolean
  readonly onConnect?: (connectorId?: string) => void
  readonly onDisconnect?: () => void
  readonly onSwitchNetwork?: () => void
  readonly onNavigate?: (navId: PortalNavId, href: string) => void
  readonly className?: string
}

interface NavItemConfig {
  readonly id: PortalNavId
  readonly label: string
  readonly href: string
  readonly icon: LucideIcon
  readonly group: 'issuer' | 'admin'
}

interface RoleFlags {
  readonly isConnected: boolean
  readonly isWrongChain: boolean
  readonly isOwner: boolean
  readonly isIssuer: boolean
  readonly isPendingOwner: boolean
}

const ISSUER_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'issue',
    label: 'Terbitkan Sertifikat',
    href: '/issuer',
    icon: FilePlus2,
    group: 'issuer',
  },
  {
    id: 'history',
    label: 'Riwayat Saya',
    href: '/issuer?tab=history',
    icon: History,
    group: 'issuer',
  },
]

const OWNER_ADMIN_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'admin-issuers',
    label: 'Kelola Issuer',
    href: '/admin',
    icon: Users,
    group: 'admin',
  },
  {
    id: 'admin-ownership',
    label: 'Transfer Ownership',
    href: '/admin?tab=ownership',
    icon: KeyRound,
    group: 'admin',
  },
  {
    id: 'admin-audit',
    label: 'Audit Semua Sertifikat',
    href: '/admin?tab=audit',
    icon: ClipboardList,
    group: 'admin',
  },
]

const PENDING_OWNER_NAV_ITEM: NavItemConfig = {
  id: 'admin-ownership',
  label: 'Terima Ownership',
  href: '/admin?tab=ownership',
  icon: KeyRound,
  group: 'admin',
}

function resolveVisibleNavItems(flags: RoleFlags): {
  readonly issuerItems: readonly NavItemConfig[]
  readonly adminItems: readonly NavItemConfig[]
} {
  if (!flags.isConnected || flags.isWrongChain) {
    return { issuerItems: [], adminItems: [] }
  }

  const issuerItems = flags.isIssuer ? ISSUER_NAV_ITEMS : []
  const adminItems = flags.isOwner
    ? OWNER_ADMIN_NAV_ITEMS
    : flags.isPendingOwner
      ? [PENDING_OWNER_NAV_ITEM]
      : []

  return { issuerItems, adminItems }
}

function truncateAddress(address: Address): string {
  if (address.length <= 12) return address
  return `${address.slice(0, 6)}…${address.slice(-4)}`
}

function formatChainLabel(chainId: number | null | undefined): string {
  if (chainId === 11155111) return 'Sepolia · 11155111'
  if (chainId === 31337) return 'Anvil · 31337'
  if (typeof chainId === 'number') return `Chain · ${chainId}`
  return 'Jaringan Belum Terdeteksi'
}

function resolveRoleBadge(flags: RoleFlags): {
  label: string
  variant: 'valid' | 'expired' | 'revoked' | 'notFound'
  icon: LucideIcon
} {
  if (!flags.isConnected) {
    return { label: 'Belum Terhubung', variant: 'notFound', icon: Wallet }
  }
  if (flags.isOwner && flags.isIssuer) {
    return { label: 'Owner · Authorized Issuer', variant: 'valid', icon: ShieldCheck }
  }
  if (flags.isOwner) {
    return { label: 'Owner', variant: 'valid', icon: KeyRound }
  }
  if (flags.isIssuer) {
    return { label: 'Authorized Issuer', variant: 'valid', icon: CheckCircle2 }
  }
  if (flags.isPendingOwner) {
    return { label: 'Calon Owner', variant: 'expired', icon: KeyRound }
  }
  return { label: 'Tidak Terdaftar', variant: 'revoked', icon: ShieldAlert }
}

interface PortalSidebarNavProps {
  readonly activeNav?: PortalNavId
  readonly issuerItems: readonly NavItemConfig[]
  readonly adminItems: readonly NavItemConfig[]
  readonly onNavigate?: (navId: PortalNavId, href: string) => void
  readonly onItemSelected?: () => void
}

function PortalSidebarNav({
  activeNav,
  issuerItems,
  adminItems,
  onNavigate,
  onItemSelected,
}: PortalSidebarNavProps) {
  const renderNavGroup = (heading: string, items: readonly NavItemConfig[]) => {
    if (items.length === 0) return null

    return (
      <div className="flex flex-col gap-1.5">
        <p className="px-3 text-[11px] font-semibold tracking-[0.08em] text-muted-ink uppercase">
          {heading}
        </p>
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const Icon = item.icon
            const isActive = activeNav === item.id

            return (
              <li key={item.id}>
                <a
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(event) => {
                    if (onNavigate) {
                      event.preventDefault()
                      onNavigate(item.id, item.href)
                    }
                    onItemSelected?.()
                  }}
                  className={cn(
                    'flex min-h-11 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25',
                    isActive
                      ? 'bg-surface-strong text-ink'
                      : 'text-body hover:bg-surface hover:text-ink',
                  )}
                >
                  <Icon
                    className={cn('size-4 shrink-0', isActive ? 'text-primary' : 'text-muted-ink')}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1 leading-snug">{item.label}</span>
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    )
  }

  return (
    <nav aria-label="Navigasi portal" className="flex flex-1 flex-col justify-between gap-6">
      <div className="flex flex-col gap-6">
        {renderNavGroup('Portal Issuer', issuerItems)}
        {renderNavGroup('Super Admin', adminItems)}
      </div>

      <div className="border-t border-border pt-4">
        <a
          href="/"
          className="flex min-h-11 items-center justify-between gap-2 rounded-md px-3 py-2 text-sm font-medium text-body transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25"
        >
          <span>Verifikasi Publik</span>
          <ExternalLink className="size-4 text-muted-ink" aria-hidden="true" />
        </a>
      </div>
    </nav>
  )
}

function NetworkPill({
  isWrongChain,
  activeChainId,
  displayChainId,
  className,
}: {
  readonly isWrongChain: boolean
  readonly activeChainId: number | null
  readonly displayChainId: number
  readonly className?: string
}) {
  return (
    <div
      data-testid="network-pill"
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium',
        isWrongChain
          ? 'border-warning bg-warning-soft text-warning'
          : 'border-border bg-surface text-ink',
        className,
      )}
    >
      {isWrongChain ? (
        <AlertTriangle className="size-3.5 shrink-0 text-warning" aria-hidden="true" />
      ) : (
        <span className="size-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
      )}
      <span className="font-mono tabular-nums">
        {isWrongChain ? `Jaringan Salah (${activeChainId})` : formatChainLabel(displayChainId)}
      </span>
    </div>
  )
}

/**
 * Authenticated workspace shell for Issuer & Super Admin with left-anchored 288px sidebar,
 * mobile Sheet drawer, Network Pill, Role Badge, and EIP-6963 Wallet Pill.
 */
export function PortalShell({
  children,
  activeNav,
  isConnected = false,
  connectedAddress = null,
  activeChainId = null,
  targetChainId = 11155111,
  isOwner = false,
  isIssuer = false,
  isPendingOwner = false,
  connectors = [],
  isConnecting = false,
  isSwitchingNetwork = false,
  onConnect,
  onDisconnect,
  onSwitchNetwork,
  onNavigate,
  className,
}: PortalShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [connectorDialogOpen, setConnectorDialogOpen] = useState(false)

  const connectedFlag = isConnected && Boolean(connectedAddress)
  const isWrongChain = connectedFlag && activeChainId !== null && activeChainId !== targetChainId
  const flags: RoleFlags = {
    isConnected: connectedFlag,
    isWrongChain,
    isOwner,
    isIssuer,
    isPendingOwner,
  }

  const displayChainId = flags.isConnected ? (activeChainId ?? targetChainId) : targetChainId
  const roleBadge = resolveRoleBadge(flags)
  const RoleIcon = roleBadge.icon
  const { issuerItems, adminItems } = resolveVisibleNavItems(flags)
  const hasSidebarNav = issuerItems.length > 0 || adminItems.length > 0

  const handleWalletButtonClick = () => {
    if (connectors.length > 1) {
      setConnectorDialogOpen(true)
      return
    }
    onConnect?.(connectors[0]?.id)
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-40 min-h-16 border-b border-border bg-canvas text-ink">
        <div className="flex min-h-16 w-full flex-wrap items-center justify-between gap-2 px-4 py-2 sm:flex-nowrap sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 lg:w-[264px] lg:shrink-0">
            {hasSidebarNav && (
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Buka menu navigasi portal"
                    className="lg:hidden"
                  >
                    <Menu className="size-5" aria-hidden="true" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[280px] p-5">
                  <SheetHeader>
                    <SheetTitle className="font-display text-xl font-medium">
                      Portal CertiProof
                    </SheetTitle>
                    <SheetDescription>
                      {issuerItems.length > 0 && adminItems.length > 0
                        ? 'Navigasi Issuer dan Super Admin'
                        : adminItems.length > 0
                          ? 'Navigasi Super Admin'
                          : 'Navigasi Portal Issuer'}
                    </SheetDescription>
                  </SheetHeader>
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-b border-border pb-3 md:hidden">
                    <NetworkPill
                      isWrongChain={isWrongChain}
                      activeChainId={activeChainId}
                      displayChainId={displayChainId}
                    />
                    <Badge variant={roleBadge.variant}>
                      <RoleIcon aria-hidden="true" />
                      <span>{roleBadge.label}</span>
                    </Badge>
                  </div>
                  <div className="mt-4 flex flex-1 flex-col">
                    <PortalSidebarNav
                      activeNav={activeNav}
                      issuerItems={issuerItems}
                      adminItems={adminItems}
                      onNavigate={onNavigate}
                      onItemSelected={() => setMobileMenuOpen(false)}
                    />
                  </div>
                </SheetContent>
              </Sheet>
            )}

            <BrandMark href="/" subtitle="Portal Workspace" />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            <ThemeToggle />

            <NetworkPill
              isWrongChain={isWrongChain}
              activeChainId={activeChainId}
              displayChainId={displayChainId}
              className="hidden sm:inline-flex"
            />

            {isWrongChain && onSwitchNetwork && (
              <Button
                type="button"
                variant="default"
                size="default"
                disabled={isSwitchingNetwork}
                aria-busy={isSwitchingNetwork}
                onClick={onSwitchNetwork}
              >
                <ArrowRightLeft aria-hidden="true" />
                <span>{isSwitchingNetwork ? 'Memindahkan...' : 'Pindah Jaringan'}</span>
              </Button>
            )}

            <Badge
              variant={roleBadge.variant}
              data-testid="role-badge"
              className="hidden md:inline-flex"
            >
              <RoleIcon aria-hidden="true" />
              <span>{roleBadge.label}</span>
            </Badge>

            {flags.isConnected && connectedAddress ? (
              <div className="flex items-center gap-2" data-testid="wallet-pill">
                <span className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 font-mono text-xs font-medium text-ink tabular-nums">
                  <Wallet className="size-3.5 text-primary" aria-hidden="true" />
                  <span>{truncateAddress(connectedAddress)}</span>
                </span>
                {onDisconnect && (
                  <Button type="button" variant="outline" onClick={onDisconnect}>
                    <LogOut className="size-4 sm:hidden" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only">Putus Koneksi</span>
                  </Button>
                )}
              </div>
            ) : (
              <Button
                type="button"
                variant="default"
                disabled={isConnecting}
                aria-busy={isConnecting}
                onClick={handleWalletButtonClick}
                data-testid="wallet-connect-button"
              >
                <Wallet aria-hidden="true" />
                <span>{isConnecting ? 'Menghubungkan...' : 'Hubungkan Wallet'}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="flex w-full flex-1">
        {hasSidebarNav && (
          <aside
            aria-label="Sidebar portal"
            className="hidden w-72 shrink-0 flex-col border-r border-border bg-surface-soft p-5 lg:flex"
          >
            <PortalSidebarNav
              activeNav={activeNav}
              issuerItems={issuerItems}
              adminItems={adminItems}
              onNavigate={onNavigate}
            />
          </aside>
        )}

        <main className={cn('min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8', className)}>
          <div className="mx-auto w-full max-w-[1120px]">{children}</div>
        </main>
      </div>

      <Dialog open={connectorDialogOpen} onOpenChange={setConnectorDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pilih Penyedia Wallet (EIP-6963)</DialogTitle>
            <DialogDescription>
              Pilih ekstensi dompet digital yang terdeteksi di browser untuk menandatangani
              transaksi.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 flex flex-col gap-2">
            {connectors.map((connector) => (
              <Button
                key={connector.id}
                type="button"
                variant="secondary"
                className="w-full justify-between"
                onClick={() => {
                  setConnectorDialogOpen(false)
                  onConnect?.(connector.id)
                }}
              >
                <span>{connector.name}</span>
                <Wallet className="size-4 text-primary" aria-hidden="true" />
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
