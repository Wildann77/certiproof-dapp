import {
  ArrowRight,
  ArrowRightLeft,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  type Address,
  type GatewayConfig,
  type GatewayError,
  type PublicGatewayPort,
  type RoleStatus,
  type SupportedChainId,
  summarizeRoleStatus,
  useRoleStatus,
  type WalletSessionState,
} from '@/lib/gateway'
import { cn } from '@/lib/utils'

export type PortalRequiredRole = 'issuer' | 'admin'

export interface WalletGuardAuthorizedContext {
  readonly address: Address
  readonly roleStatus: RoleStatus
}

export interface WalletGuardViewProps {
  readonly requiredRole: PortalRequiredRole
  readonly session: WalletSessionState
  readonly roleStatus: RoleStatus | null
  readonly isLoading?: boolean
  readonly error?: GatewayError | null
  readonly configError?: GatewayError | null
  readonly onRetry?: () => void
  readonly onNavigate?: (href: string) => void
  readonly className?: string
  readonly children: ReactNode | ((context: WalletGuardAuthorizedContext) => ReactNode)
}

export interface WalletGuardProps {
  readonly requiredRole: PortalRequiredRole
  readonly gateway?: PublicGatewayPort
  readonly config?: GatewayConfig
  readonly onNavigate?: (href: string) => void
  readonly className?: string
  readonly children: ReactNode | ((context: WalletGuardAuthorizedContext) => ReactNode)
}

function formatNetworkName(chainId: number | null | undefined): string {
  if (chainId === 11155111) return 'Ethereum Sepolia (11155111)'
  if (chainId === 31337) return 'Anvil Lokal (31337)'
  if (typeof chainId === 'number') return `Chain ID ${chainId}`
  return 'Jaringan tidak dikenal'
}

function formatTargetChainName(chainId: SupportedChainId): string {
  return chainId === 11155111 ? 'Ethereum Sepolia (11155111)' : 'Anvil Lokal (31337)'
}

function isRoleAuthorized(requiredRole: PortalRequiredRole, roleStatus: RoleStatus): boolean {
  if (requiredRole === 'issuer') {
    return roleStatus.isIssuer
  }
  return roleStatus.isOwner || roleStatus.isPendingOwner
}

function GuardLoadingSkeleton({ className }: { readonly className?: string }) {
  return (
    <section
      aria-label="Memeriksa otorisasi Wallet"
      aria-busy="true"
      className={cn('rounded-xl border border-border bg-surface/65 p-6 sm:p-8', className)}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-7 w-36 rounded-full" />
        </div>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    </section>
  )
}

/**
 * Pure presentation and state-gate component enforcing Wallet connection, target chain parity,
 * and on-chain role authorization (`Authorized Issuer` or `Owner / Calon Owner`).
 */
export function WalletGuardView({
  requiredRole,
  session,
  roleStatus,
  isLoading = false,
  error = null,
  configError = null,
  onRetry,
  onNavigate,
  className,
  children,
}: WalletGuardViewProps) {
  const [connectorDialogOpen, setConnectorDialogOpen] = useState(false)

  if (configError) {
    return (
      <div className={className}>
        <ErrorBanner
          title="Konfigurasi Gateway Belum Lengkap"
          message={configError.message}
          code={configError.code}
        />
      </div>
    )
  }

  const handleConnectClick = () => {
    if (session.connectors.length > 1) {
      setConnectorDialogOpen(true)
      return
    }
    void session.connectWallet(session.connectors[0]?.id)
  }

  if (!session.isConnected || !session.address) {
    const portalLabel =
      requiredRole === 'issuer' ? 'Portal Penerbit (Issuer)' : 'Portal Super Admin'
    const roleRequirement =
      requiredRole === 'issuer'
        ? 'Authorized Issuer aktif'
        : 'Owner kontrak atau Calon Owner (Pending Owner)'

    return (
      <section
        data-testid="wallet-guard-disconnected"
        className={cn('rounded-xl border border-border bg-surface/65 p-6 sm:p-8', className)}
      >
        <div className="flex max-w-2xl flex-col gap-4">
          <Badge variant="notFound" className="w-fit">
            <Wallet aria-hidden="true" />
            <span>Wallet Belum Terhubung</span>
          </Badge>

          <div className="space-y-2">
            <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
              Hubungkan Wallet untuk Masuk ke {portalLabel}
            </h2>
            <p className="text-sm leading-relaxed text-body sm:text-base">
              Seluruh transaksi tulis di blockchain ditandatangani langsung melalui Wallet EIP-6963
              Anda. Akses halaman ini memerlukan peran <strong>{roleRequirement}</strong> pada
              jaringan <strong>{formatTargetChainName(session.targetChainId)}</strong>.
            </p>
          </div>

          {session.actionError && (
            <ErrorBanner
              title="Koneksi Wallet Gagal"
              message={session.actionError.message}
              code={session.actionError.code}
              onRetry={handleConnectClick}
              retryLabel="Coba Hubungkan Lagi"
              onDismiss={session.clearActionError}
            />
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              type="button"
              variant="default"
              disabled={session.isConnecting}
              aria-busy={session.isConnecting}
              onClick={handleConnectClick}
            >
              <Wallet aria-hidden="true" />
              <span>{session.isConnecting ? 'Menghubungkan Wallet...' : 'Hubungkan Wallet'}</span>
            </Button>
          </div>
        </div>

        <Dialog open={connectorDialogOpen} onOpenChange={setConnectorDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Pilih Penyedia Wallet (EIP-6963)</DialogTitle>
              <DialogDescription>
                Pilih ekstensi dompet digital yang terdeteksi di browser untuk menandatangani
                transaksi portal.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-2 flex flex-col gap-2">
              {session.connectors.map((connector) => (
                <Button
                  key={connector.id}
                  type="button"
                  variant="secondary"
                  className="w-full justify-between"
                  onClick={() => {
                    setConnectorDialogOpen(false)
                    void session.connectWallet(connector.id)
                  }}
                >
                  <span>{connector.name}</span>
                  <Wallet className="size-4 text-primary" aria-hidden="true" />
                </Button>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </section>
    )
  }

  if (session.isWrongChain) {
    return (
      <section
        data-testid="wallet-guard-wrong-chain"
        className={cn('rounded-xl border border-border bg-surface/65 p-6 sm:p-8', className)}
      >
        <div className="flex max-w-2xl flex-col gap-4">
          <Badge variant="expired" className="w-fit">
            <ShieldAlert aria-hidden="true" />
            <span>Jaringan Wallet Tidak Sesuai</span>
          </Badge>

          <div className="space-y-2">
            <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
              Pindahkan Jaringan Wallet ke {formatTargetChainName(session.targetChainId)}
            </h2>
            <p className="text-sm leading-relaxed text-body sm:text-base">
              Wallet Anda saat ini terhubung ke{' '}
              <span className="font-mono text-ink">{formatNetworkName(session.activeChainId)}</span>
              . Transaksi tulis diblokir hingga jaringan berpindah ke{' '}
              <span className="font-mono text-ink">
                {formatTargetChainName(session.targetChainId)}
              </span>
              .
            </p>
          </div>

          <ErrorBanner
            tone="warning"
            code={session.actionError?.code ?? 'WRONG_CHAIN'}
            title="Jaringan Salah"
            message={
              session.actionError?.message ??
              `Aplikasi menargetkan ${formatTargetChainName(session.targetChainId)} agar transaksi tidak terkirim ke jaringan yang keliru.`
            }
            onSwitchNetwork={() => void session.switchToTargetChain()}
            switchNetworkLabel={
              session.isSwitchingNetwork ? 'Memindahkan Jaringan...' : 'Pindah Jaringan'
            }
            onDismiss={session.actionError ? session.clearActionError : undefined}
          />
        </div>
      </section>
    )
  }

  if (isLoading) {
    return <GuardLoadingSkeleton className={className} />
  }

  if (error || !roleStatus) {
    return (
      <div className={className} data-testid="wallet-guard-error">
        <ErrorBanner
          title="Gagal Memverifikasi Peran On-Chain"
          message={
            error?.message ?? 'Tidak dapat membaca status peran Wallet dari kontrak Proxy saat ini.'
          }
          code={error?.code ?? 'RPC_NETWORK_ERROR'}
          onRetry={onRetry}
        />
      </div>
    )
  }

  if (!isRoleAuthorized(requiredRole, roleStatus)) {
    const roleSummary = summarizeRoleStatus(roleStatus, true)
    const isOwnerWithoutIssuer =
      requiredRole === 'issuer' && roleStatus.isOwner && !roleStatus.isIssuer

    return (
      <section
        data-testid="wallet-guard-unauthorized"
        className={cn('rounded-xl border border-border bg-surface/65 p-6 sm:p-8', className)}
      >
        <div className="flex max-w-2xl flex-col gap-4">
          <Badge variant={roleSummary.isOwner ? 'valid' : 'revoked'} className="w-fit">
            {roleSummary.isOwner ? (
              <KeyRound aria-hidden="true" />
            ) : (
              <ShieldAlert aria-hidden="true" />
            )}
            <span>Status Peran: {roleSummary.label}</span>
          </Badge>

          <div className="space-y-2">
            <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
              {isOwnerWithoutIssuer
                ? 'Owner Belum Terdaftar sebagai Authorized Issuer'
                : 'Akses Portal Tidak Diizinkan'}
            </h2>
            <p className="text-sm leading-relaxed text-body sm:text-base">
              {isOwnerWithoutIssuer ? (
                <>
                  Alamat{' '}
                  <code className="break-all font-mono text-xs text-ink">{session.address}</code>{' '}
                  adalah <strong>Owner</strong> kontrak, tetapi hak menerbitkan sertifikat tidak
                  otomatis aktif untuk Owner. Daftarkan alamat ini sebagai Authorized Issuer di
                  halaman Super Admin terlebih dahulu.
                </>
              ) : requiredRole === 'issuer' ? (
                <>
                  Alamat{' '}
                  <code className="break-all font-mono text-xs text-ink">{session.address}</code>{' '}
                  tidak terdaftar sebagai <strong>Authorized Issuer</strong> aktif pada kontrak
                  Proxy. Hubungi Super Admin (Owner) untuk mendapatkan otorisasi penerbitan.
                </>
              ) : requiredRole === 'admin' && !roleStatus.isIssuer ? (
                <>
                  Wallet{' '}
                  <code className="break-all font-mono text-xs text-ink">{session.address}</code>{' '}
                  belum memiliki role <strong>Issuer</strong>, <strong>Owner</strong>, maupun{' '}
                  <strong>Calon Owner</strong> pada kontrak saat ini.
                </>
              ) : (
                <>
                  Alamat{' '}
                  <code className="break-all font-mono text-xs text-ink">{session.address}</code>{' '}
                  bukan <strong>Owner</strong> maupun <strong>Calon Owner</strong> kontrak saat ini.
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-border/80 pt-4">
            {isOwnerWithoutIssuer && (
              <Button asChild variant="default">
                <a
                  href="/admin"
                  onClick={(event) => {
                    if (onNavigate) {
                      event.preventDefault()
                      onNavigate('/admin')
                    }
                  }}
                >
                  <span>Buka Super Admin (/admin)</span>
                  <ArrowRight aria-hidden="true" />
                </a>
              </Button>
            )}

            {requiredRole === 'admin' && roleStatus.isIssuer && (
              <Button asChild variant="secondary">
                <a
                  href="/issuer"
                  onClick={(event) => {
                    if (onNavigate) {
                      event.preventDefault()
                      onNavigate('/issuer')
                    }
                  }}
                >
                  <span>Buka Portal Issuer (/issuer)</span>
                  <ArrowRight aria-hidden="true" />
                </a>
              </Button>
            )}

            <Button type="button" variant="outline" onClick={session.disconnectWallet}>
              Ganti / Putus Wallet
            </Button>

            {onRetry && (
              <Button type="button" variant="ghost" onClick={onRetry}>
                <ArrowRightLeft aria-hidden="true" />
                <span>Periksa Ulang Peran</span>
              </Button>
            )}
          </div>
        </div>
      </section>
    )
  }

  return (
    <div data-testid="wallet-guard-authorized" className={className}>
      {typeof children === 'function'
        ? children({ address: session.address, roleStatus })
        : children}
    </div>
  )
}

/**
 * Connected Wallet & Role Guard that reads Wagmi session state and on-chain role status
 * via `@/lib/gateway` before rendering `/issuer` or `/admin` workspace content.
 */
export function WalletGuard({
  requiredRole,
  gateway,
  config,
  onNavigate,
  className,
  children,
}: WalletGuardProps) {
  const { session, configError, roleStatus, isLoading, error, refetch } = useRoleStatus({
    gateway,
    config,
  })

  return (
    <WalletGuardView
      requiredRole={requiredRole}
      session={session}
      roleStatus={roleStatus}
      isLoading={isLoading}
      error={error}
      configError={configError}
      onRetry={() => void refetch()}
      onNavigate={onNavigate}
      className={className}
    >
      {children}
    </WalletGuardView>
  )
}

export function RoleStatusSummaryPill({
  roleStatus,
  isConnected,
}: {
  readonly roleStatus: RoleStatus | null
  readonly isConnected: boolean
}) {
  const summary = summarizeRoleStatus(roleStatus, isConnected)
  const variant =
    summary.key === 'owner-issuer' || summary.key === 'owner' || summary.key === 'issuer'
      ? 'valid'
      : summary.key === 'pending-owner'
        ? 'expired'
        : summary.key === 'unauthorized'
          ? 'revoked'
          : 'notFound'

  return (
    <Badge variant={variant}>
      <ShieldCheck aria-hidden="true" />
      <span>{summary.label}</span>
    </Badge>
  )
}
