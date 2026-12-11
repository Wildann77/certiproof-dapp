import {
  CheckCircle2,
  ExternalLink,
  History,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldAlert,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { SIMPLE_TX_STEPS, TxStepper } from '@/components/TxStepper'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { buildExplorerAddressUrl, buildExplorerTxUrl, truncateHex } from '@/lib/format'
import type { PublicGatewayPort, RoleStatus, WalletGatewayPort } from '@/lib/gateway'
import { cn } from '@/lib/utils'
import {
  type ActiveIssuerEntry,
  type AdminGatewayConfig,
  useAdminIssuers,
  validateGrantIssuerAddress,
} from './useAdminIssuers'

export interface ManageIssuersPanelProps {
  readonly roleStatus: RoleStatus
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: AdminGatewayConfig
  readonly onOpenOwnershipTab?: () => void
  readonly className?: string
}

/**
 * Super Admin panel for granting and revoking Authorized Issuer privileges,
 * listing active issuers derived from `IssuerGranted`/`IssuerRevoked` logs,
 * and reviewing the complete chronological role audit trail.
 */
export function ManageIssuersPanel({
  roleStatus,
  publicGateway,
  walletGateway,
  config,
  onOpenOwnershipTab,
  className,
}: ManageIssuersPanelProps) {
  const inputId = useId()
  const [addressInput, setAddressInput] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<ActiveIssuerEntry | null>(null)

  const {
    config: resolvedConfig,
    roleEvents,
    activeIssuers,
    isLoadingLogs,
    isFetchingLogs,
    logsError,
    refetchLogs,
    mutationState,
    isSubmitting,
    grantIssuer,
    revokeIssuer,
    clearMutationState,
  } = useAdminIssuers({
    roleStatus,
    publicGateway,
    walletGateway,
    config,
  })

  const isOwner = roleStatus.isOwner

  const handleGrantSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isOwner) return

    const validation = validateGrantIssuerAddress(addressInput, activeIssuers)
    if (!validation.ok) {
      setFieldError(validation.message)
      return
    }

    setFieldError(null)
    const ok = await grantIssuer(validation.address)
    if (ok) {
      setAddressInput('')
    }
  }

  const handleConfirmRevoke = async () => {
    if (!isOwner || !revokeTarget) return
    const ok = await revokeIssuer(revokeTarget.address)
    if (ok) {
      setRevokeTarget(null)
    }
  }

  const activeGrantState = mutationState?.action === 'grant' ? mutationState : null
  const activeRevokeState = mutationState?.action === 'revoke' ? mutationState : null

  return (
    <section data-testid="admin-issuers-panel" className={cn('flex flex-col gap-6', className)}>
      {!isOwner && (
        <div
          data-testid="admin-owner-lock-banner"
          role="note"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-warning/35 bg-warning-soft/75 p-5 text-sm text-ink"
        >
          <div className="flex max-w-2xl items-start gap-3">
            <KeyRound className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-medium">Akses Kelola Issuer Terkunci untuk Calon Owner</p>
              <p className="text-body">
                Anda saat ini berstatus <strong>Calon Owner (Pending Owner)</strong>. Terima
                kepemilikan kontrak terlebih dahulu melalui tab <strong>Transfer Ownership</strong>{' '}
                sebelum menambah atau mencabut Authorized Issuer.
              </p>
            </div>
          </div>

          {onOpenOwnershipTab && (
            <Button type="button" variant="default" onClick={onOpenOwnershipTab}>
              Buka Transfer Ownership
            </Button>
          )}
        </div>
      )}

      {/* Page Header & Grant Issuer Form */}
      <div className="flex flex-col gap-1.5 border-b border-border/80 pb-5">
        <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
          Kelola Authorized Issuer
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-body">
          Daftarkan alamat wallet lembaga agar dapat menerbitkan sertifikat on-chain. Pencabutan
          status Issuer menghentikan penerbitan baru tanpa membatalkan sertifikat sah yang sudah
          terbit sebelumnya.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface/55 p-6 sm:p-8">
        <form
          onSubmit={(e) => void handleGrantSubmit(e)}
          noValidate
          className="flex flex-col gap-4"
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={inputId}>Alamat Wallet Lembaga (Ethereum Address)</Label>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex-1">
                <Input
                  id={inputId}
                  name="issuerAddress"
                  value={addressInput}
                  onChange={(event) => {
                    setAddressInput(event.target.value)
                    if (fieldError) setFieldError(null)
                  }}
                  placeholder="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
                  disabled={!isOwner || isSubmitting}
                  aria-invalid={Boolean(fieldError)}
                  aria-describedby={fieldError ? `${inputId}-err` : undefined}
                  className="font-mono text-xs sm:text-sm"
                />
                {fieldError && (
                  <p id={`${inputId}-err`} className="mt-1.5 text-xs text-error">
                    {fieldError}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                variant="default"
                disabled={!isOwner || isSubmitting}
                aria-busy={activeGrantState?.phase === 'running'}
                className="sm:shrink-0"
              >
                {activeGrantState?.phase === 'running' ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Mendaftarkan...</span>
                  </>
                ) : (
                  <>
                    <UserPlus aria-hidden="true" />
                    <span>Tambah Issuer</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          {activeGrantState && (
            <TxStepper
              steps={SIMPLE_TX_STEPS}
              activeStepIndex={activeGrantState.phase === 'running' ? 0 : 1}
              status={activeGrantState.phase}
              errorStepIndex={activeGrantState.phase === 'error' ? 0 : undefined}
              statusMessage={
                activeGrantState.phase === 'running'
                  ? `Menunggu tanda tangan Wallet dan konfirmasi blok untuk grantIssuer(${truncateHex(activeGrantState.targetAddress)})...`
                  : activeGrantState.phase === 'success'
                    ? `Alamat ${truncateHex(activeGrantState.targetAddress)} resmi aktif sebagai Authorized Issuer.`
                    : activeGrantState.error?.message
              }
            />
          )}

          {activeGrantState?.phase === 'error' && activeGrantState.error && (
            <ErrorBanner
              title="Pendaftaran Issuer Gagal"
              message={activeGrantState.error.message}
              code={activeGrantState.error.code}
              onRetry={() => void grantIssuer(activeGrantState.targetAddress)}
              retryLabel="Coba Lagi"
              onDismiss={clearMutationState}
            />
          )}

          {activeGrantState?.phase === 'success' && activeGrantState.result && (
            <div
              data-testid="grant-issuer-success"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/35 bg-success-soft/75 p-4 text-sm text-ink"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                <div>
                  <p className="font-medium">
                    Authorized Issuer aktif pada blok #
                    {activeGrantState.result.blockNumber.toString()}.
                  </p>
                  <p className="break-all font-mono text-xs text-body">
                    {activeGrantState.targetAddress}
                  </p>
                </div>
              </div>
              {buildExplorerTxUrl(resolvedConfig?.explorerUrl, activeGrantState.result.txHash) && (
                <Button asChild variant="outline">
                  <a
                    href={
                      buildExplorerTxUrl(
                        resolvedConfig?.explorerUrl,
                        activeGrantState.result.txHash,
                      ) ?? '#'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Explorer TX</span>
                    <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Active Issuers & Role History */}
      <div className="border-t border-border/80 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="size-5 text-primary" aria-hidden="true" />
            <div>
              <h3 className="text-lg font-medium text-ink">Daftar Authorized Issuer Aktif</h3>
              <p className="text-xs text-muted-ink">
                Dibentuk dari event log <code className="font-mono">IssuerGranted</code> &amp;{' '}
                <code className="font-mono">IssuerRevoked</code> ({activeIssuers.length} aktif)
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={isLoadingLogs || isFetchingLogs}
            aria-busy={isFetchingLogs}
            onClick={refetchLogs}
          >
            <RefreshCw className={cn(isFetchingLogs && 'animate-spin')} aria-hidden="true" />
            <span>{isFetchingLogs ? 'Memuat...' : 'Muat Ulang'}</span>
          </Button>
        </div>

        {activeRevokeState?.phase === 'success' && activeRevokeState.result && (
          <div
            data-testid="revoke-issuer-success"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/35 bg-success-soft/75 p-4 text-sm text-ink"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <p>
                Akses Issuer{' '}
                <code className="break-all font-mono text-xs">
                  {activeRevokeState.targetAddress}
                </code>{' '}
                telah dicabut. Sertifikat lama tetap valid.
              </p>
            </div>
            {buildExplorerTxUrl(resolvedConfig?.explorerUrl, activeRevokeState.result.txHash) && (
              <Button asChild variant="outline">
                <a
                  href={
                    buildExplorerTxUrl(
                      resolvedConfig?.explorerUrl,
                      activeRevokeState.result.txHash,
                    ) ?? '#'
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>Explorer TX</span>
                  <ExternalLink aria-hidden="true" />
                </a>
              </Button>
            )}
          </div>
        )}

        <div className="mt-5">
          {isLoadingLogs ? (
            <div className="flex flex-col gap-3" aria-busy="true">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : logsError ? (
            <ErrorBanner
              title="Gagal Membaca Daftar Issuer"
              message={logsError.message}
              code={logsError.code}
              onRetry={refetchLogs}
            />
          ) : activeIssuers.length === 0 ? (
            <div
              data-testid="active-issuers-empty"
              className="rounded-xl border border-dashed border-border bg-surface-soft px-6 py-8 text-center text-sm text-muted-ink"
            >
              Belum ada Authorized Issuer aktif yang tercatat di kontrak Proxy.
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {activeIssuers.map((entry) => {
                const addressUrl = buildExplorerAddressUrl(
                  resolvedConfig?.explorerUrl,
                  entry.address,
                )
                return (
                  <li
                    key={entry.address.toLowerCase()}
                    data-testid={`active-issuer-${entry.address.toLowerCase()}`}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-surface/45 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="valid">Aktif</Badge>
                        <code className="break-all font-mono text-xs font-medium text-ink sm:text-sm">
                          {entry.address}
                        </code>
                      </div>
                      <p className="font-mono text-xs text-muted-ink tabular-nums">
                        Blok #{entry.blockNumber.toString()} · Diberikan oleh{' '}
                        {truncateHex(entry.grantedBy)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {addressUrl && (
                        <Button asChild variant="outline">
                          <a href={addressUrl} target="_blank" rel="noopener noreferrer">
                            <span>Explorer</span>
                            <ExternalLink aria-hidden="true" />
                          </a>
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={!isOwner || isSubmitting}
                        onClick={() => {
                          clearMutationState()
                          setRevokeTarget(entry)
                        }}
                      >
                        <UserMinus aria-hidden="true" />
                        <span>Cabut Akses</span>
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Chronological Role Audit Log */}
        {!isLoadingLogs && !logsError && roleEvents.length > 0 && (
          <div className="mt-8 border-t border-border/80 pt-6">
            <div className="flex items-center gap-2">
              <History className="size-4 text-muted-ink" aria-hidden="true" />
              <h4 className="text-sm font-medium text-ink">
                Riwayat Perubahan Hak Akses Issuer ({roleEvents.length})
              </h4>
            </div>
            <ul className="mt-3 flex flex-col gap-2">
              {roleEvents.map((ev) => {
                const txLink = buildExplorerTxUrl(resolvedConfig?.explorerUrl, ev.txHash)
                return (
                  <li
                    key={`${ev.txHash}-${ev.logIndex}`}
                    data-testid={`issuer-log-${ev.type}-${ev.issuer.toLowerCase()}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/80 bg-canvas/80 px-4 py-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge variant={ev.type === 'granted' ? 'valid' : 'revoked'}>
                        {ev.type === 'granted' ? 'IssuerGranted' : 'IssuerRevoked'}
                      </Badge>
                      <code className="break-all font-mono text-ink">{ev.issuer}</code>
                      <span className="font-mono text-muted-ink tabular-nums">
                        Blok #{ev.blockNumber.toString()}
                      </span>
                    </div>
                    {txLink && (
                      <a
                        href={txLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-accent underline-offset-4 hover:underline"
                      >
                        <span>Lihat TX</span>
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Confirm Revoke Issuer Dialog */}
      <Dialog
        open={Boolean(revokeTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && activeRevokeState?.phase !== 'running') {
            setRevokeTarget(null)
          }
        }}
      >
        <DialogContent
          showCloseButton={activeRevokeState?.phase !== 'running'}
          data-testid="revoke-issuer-dialog"
        >
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal tracking-tight">
              Cabut Status Authorized Issuer
            </DialogTitle>
            <DialogDescription>
              Lembaga ini tidak akan lagi dapat menerbitkan sertifikat baru setelah transaksi
              dikonfirmasi.
            </DialogDescription>
          </DialogHeader>

          {revokeTarget && (
            <div className="space-y-3">
              <div className="rounded-lg border border-border bg-surface-soft p-3.5">
                <p className="text-[11px] font-semibold tracking-[0.08em] text-muted-ink uppercase">
                  Alamat Issuer Target
                </p>
                <p className="mt-1 break-all font-mono text-xs text-ink sm:text-sm">
                  {revokeTarget.address}
                </p>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft/70 p-3.5 text-xs leading-relaxed text-body">
                <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                <p>
                  Sertifikat yang sudah diterbitkan saat Issuer ini masih aktif tetap valid dan
                  dapat diverifikasi oleh publik.
                </p>
              </div>
            </div>
          )}

          {activeRevokeState && (
            <TxStepper
              steps={SIMPLE_TX_STEPS}
              activeStepIndex={activeRevokeState.phase === 'running' ? 0 : 1}
              status={activeRevokeState.phase}
              errorStepIndex={activeRevokeState.phase === 'error' ? 0 : undefined}
              statusMessage={
                activeRevokeState.phase === 'running'
                  ? 'Menunggu tanda tangan Wallet dan konfirmasi blok untuk revokeIssuer...'
                  : activeRevokeState.error?.message
              }
            />
          )}

          {activeRevokeState?.phase === 'error' && activeRevokeState.error && (
            <ErrorBanner
              title="Pencabutan Issuer Gagal"
              message={activeRevokeState.error.message}
              code={activeRevokeState.error.code}
              onRetry={() => void handleConfirmRevoke()}
              onDismiss={clearMutationState}
            />
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={activeRevokeState?.phase === 'running'}
              onClick={() => setRevokeTarget(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={activeRevokeState?.phase === 'running'}
              aria-busy={activeRevokeState?.phase === 'running'}
              onClick={() => void handleConfirmRevoke()}
            >
              {activeRevokeState?.phase === 'running' ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  <span>Mencabut Akses...</span>
                </>
              ) : (
                <span>Konfirmasi Cabut Issuer</span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
