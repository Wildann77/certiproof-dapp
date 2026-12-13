import {
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  History,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { type FormEvent, useId, useState } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { SIMPLE_TX_STEPS, TxStepper } from '@/components/TxStepper'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { buildExplorerAddressUrl, buildExplorerTxUrl } from '@/lib/format'
import type { PublicGatewayPort, RoleStatus, WalletGatewayPort } from '@/lib/gateway'
import { cn } from '@/lib/utils'
import type { AdminGatewayConfig } from './useAdminIssuers'
import { useAdminOwnership, validateNewOwnerAddress } from './useAdminOwnership'

export interface OwnershipTransferPanelProps {
  readonly roleStatus: RoleStatus
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: AdminGatewayConfig
  readonly className?: string
}

/**
 * Super Admin two-step ownership transfer (`transferOwnership` -> `acceptOwnership`)
 * and read-only UUPS proxy upgrade audit history (`Upgraded` events).
 */
export function OwnershipTransferPanel({
  roleStatus,
  publicGateway,
  walletGateway,
  config,
  className,
}: OwnershipTransferPanelProps) {
  const newOwnerInputId = useId()
  const confirmCheckId = useId()

  const [newOwnerInput, setNewOwnerInput] = useState('')
  const [confirmChecked, setConfirmChecked] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)

  const {
    config: resolvedConfig,
    txState,
    isSubmitting,
    initiateTransfer,
    acceptOwnership,
    clearTxState,
    upgradeEvents,
    isLoadingUpgrades,
    isFetchingUpgrades,
    upgradeLogsError,
    refetchUpgrades,
  } = useAdminOwnership({
    roleStatus,
    publicGateway,
    walletGateway,
    config,
  })

  const handleTransferSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!roleStatus.isOwner) return

    const validation = validateNewOwnerAddress(newOwnerInput, roleStatus.owner)
    if (!validation.ok) {
      setFieldError(validation.message)
    } else {
      setFieldError(null)
    }

    if (!confirmChecked) {
      setConfirmError('Centang konfirmasi keamanan alamat calon Owner terlebih dahulu.')
    } else {
      setConfirmError(null)
    }

    if (!validation.ok || !confirmChecked) {
      return
    }

    const ok = await initiateTransfer(validation.address)
    if (ok) {
      setNewOwnerInput('')
      setConfirmChecked(false)
    }
  }

  const isPendingOwnerOnly = !roleStatus.isOwner && roleStatus.isPendingOwner
  const transferState = txState?.action === 'transfer' ? txState : null
  const acceptState = txState?.action === 'accept' ? txState : null

  return (
    <section data-testid="admin-ownership-panel" className={cn('flex flex-col gap-6', className)}>
      {/* Current Owner & Pending Owner Overview */}
      <div className="flex flex-col gap-1.5 border-b border-border/80 pb-5">
        <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
          Kepemilikan Kontrak &amp; UUPS (2-Tahap)
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-body">
          Perpindahan kepemilikan menggunakan pola <code className="font-mono">Ownable2Step</code>:
          Owner saat ini mengusulkan alamat baru, lalu wallet calon Owner wajib memanggil{' '}
          <code className="font-mono">acceptOwnership()</code> agar perpindahan efektif.
        </p>
      </div>

      <dl className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface/55 p-5">
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-muted-ink">
            <span>OWNER AKTIF SAAT INI</span>
            <Badge variant="valid">Owner</Badge>
          </dt>
          <dd className="mt-2 break-all font-mono text-xs font-medium text-ink sm:text-sm">
            {roleStatus.owner}
          </dd>
          {buildExplorerAddressUrl(resolvedConfig?.explorerUrl, roleStatus.owner) && (
            <a
              href={buildExplorerAddressUrl(resolvedConfig?.explorerUrl, roleStatus.owner) ?? '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent underline-offset-4 hover:underline"
            >
              <span>Lihat di Explorer</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface/55 p-5">
          <dt className="flex items-center justify-between gap-2 text-xs font-medium text-muted-ink">
            <span>CALON OWNER (PENDING OWNER)</span>
            <Badge variant={roleStatus.pendingOwner ? 'expired' : 'notFound'}>
              {roleStatus.pendingOwner ? 'Menunggu Konfirmasi' : 'Tidak Ada'}
            </Badge>
          </dt>
          <dd className="mt-2 break-all font-mono text-xs font-medium text-ink sm:text-sm">
            {roleStatus.pendingOwner ?? 'Belum ada transfer kepemilikan yang tertunda.'}
          </dd>
        </div>
      </dl>

      {/* Step 2: Accept Ownership Card for Pending Owner */}
      {roleStatus.isPendingOwner && (
        <div
          data-testid="accept-ownership-card"
          className="rounded-xl border border-primary/50 bg-surface/85 p-6 sm:p-8"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <KeyRound className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <h3 className="text-lg font-medium text-ink">
                  Terima Hak Kepemilikan Kontrak (Tahap 2)
                </h3>
                <p className="text-sm leading-relaxed text-body">
                  Alamat Wallet Anda (
                  <code className="break-all font-mono text-xs">{roleStatus.address}</code>) telah
                  ditunjuk sebagai calon Owner baru. Klik tombol di bawah untuk menyelesaikan
                  perpindahan kepemilikan secara permanen.
                </p>
              </div>
            </div>

            {acceptState && (
              <TxStepper
                steps={SIMPLE_TX_STEPS}
                activeStepIndex={acceptState.phase === 'running' ? 0 : 1}
                status={acceptState.phase}
                errorStepIndex={acceptState.phase === 'error' ? 0 : undefined}
                statusMessage={
                  acceptState.phase === 'running'
                    ? 'Menunggu tanda tangan Wallet dan konfirmasi blok untuk acceptOwnership...'
                    : acceptState.phase === 'success'
                      ? 'Selamat, alamat Wallet Anda kini resmi menjadi Owner kontrak.'
                      : acceptState.error?.message
                }
              />
            )}

            {acceptState?.phase === 'error' && acceptState.error && (
              <ErrorBanner
                title="Penerimaan Kepemilikan Gagal"
                message={acceptState.error.message}
                code={acceptState.error.code}
                onRetry={() => void acceptOwnership()}
                onDismiss={clearTxState}
              />
            )}

            {acceptState?.phase === 'success' && acceptState.result && (
              <div
                data-testid="accept-ownership-success"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/35 bg-success-soft/75 p-4 text-sm text-ink"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                  <span>
                    Kepemilikan diterima pada blok #{acceptState.result.blockNumber.toString()}.
                  </span>
                </div>
                {buildExplorerTxUrl(resolvedConfig?.explorerUrl, acceptState.result.txHash) && (
                  <Button asChild variant="outline">
                    <a
                      href={
                        buildExplorerTxUrl(
                          resolvedConfig?.explorerUrl,
                          acceptState.result.txHash,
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

            <div>
              <Button
                type="button"
                variant="default"
                disabled={isSubmitting}
                aria-busy={acceptState?.phase === 'running'}
                onClick={() => void acceptOwnership()}
              >
                {acceptState?.phase === 'running' ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Memproses Penerimaan...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck aria-hidden="true" />
                    <span>Terima Kepemilikan (acceptOwnership)</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Initiate Transfer Ownership (Active Owner only) */}
      {roleStatus.isOwner && (
        <div
          data-testid="initiate-transfer-card"
          className="rounded-xl border border-border bg-surface/65 p-6 sm:p-8"
        >
          <h3 className="text-lg font-medium text-ink">Inisiasi Transfer Ownership (Tahap 1)</h3>
          <p className="mt-1 text-sm text-body">
            Tunjuk alamat calon Owner baru (mis. wallet cadangan atau multisig). Kepemilikan Anda
            tetap aktif hingga calon Owner memanggil{' '}
            <code className="font-mono">acceptOwnership</code>.
          </p>

          <form
            onSubmit={(e) => void handleTransferSubmit(e)}
            noValidate
            className="mt-5 flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor={newOwnerInputId}>Alamat Wallet Calon Owner Baru</Label>
              <Input
                id={newOwnerInputId}
                name="newOwnerAddress"
                value={newOwnerInput}
                onChange={(event) => {
                  setNewOwnerInput(event.target.value)
                  if (fieldError) setFieldError(null)
                }}
                placeholder="0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? `${newOwnerInputId}-err` : undefined}
                className="font-mono text-xs sm:text-sm"
              />
              {fieldError && (
                <p id={`${newOwnerInputId}-err`} className="text-xs text-error">
                  {fieldError}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-start gap-3">
                <Checkbox
                  id={confirmCheckId}
                  checked={confirmChecked}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(confirmError)}
                  aria-describedby={confirmError ? `${confirmCheckId}-err` : undefined}
                  onCheckedChange={(checked) => {
                    setConfirmChecked(checked === true)
                    if (confirmError) setConfirmError(null)
                  }}
                />
                <Label
                  htmlFor={confirmCheckId}
                  className="cursor-pointer text-sm leading-snug font-normal text-ink"
                >
                  Saya memastikan alamat calon Owner baru valid dan siap menerima kepemilikan
                  kontrak UUPS ini.
                </Label>
              </div>
              {confirmError && (
                <p id={`${confirmCheckId}-err`} className="pl-8 text-xs text-error">
                  {confirmError}
                </p>
              )}
            </div>

            {transferState && (
              <TxStepper
                steps={SIMPLE_TX_STEPS}
                activeStepIndex={transferState.phase === 'running' ? 0 : 1}
                status={transferState.phase}
                errorStepIndex={transferState.phase === 'error' ? 0 : undefined}
                statusMessage={
                  transferState.phase === 'running'
                    ? 'Menunggu tanda tangan Wallet dan konfirmasi blok untuk transferOwnership...'
                    : transferState.phase === 'success'
                      ? 'Calon Owner baru berhasil ditetapkan. Menunggu acceptOwnership dari wallet tujuan.'
                      : transferState.error?.message
                }
              />
            )}

            {transferState?.phase === 'error' && transferState.error && (
              <ErrorBanner
                title="Inisiasi Transfer Ownership Gagal"
                message={transferState.error.message}
                code={transferState.error.code}
                onRetry={() => {
                  if (transferState.targetAddress) {
                    void initiateTransfer(transferState.targetAddress)
                  }
                }}
                onDismiss={clearTxState}
              />
            )}

            {transferState?.phase === 'success' && transferState.result && (
              <div
                data-testid="transfer-ownership-success"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-success/35 bg-success-soft/75 p-4 text-sm text-ink"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 size-4 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium">
                      Usulan transfer kepemilikan tercatat pada blok #
                      {transferState.result.blockNumber.toString()}.
                    </p>
                    <p className="break-all font-mono text-xs text-body">
                      {transferState.targetAddress}
                    </p>
                  </div>
                </div>
                {buildExplorerTxUrl(resolvedConfig?.explorerUrl, transferState.result.txHash) && (
                  <Button asChild variant="outline">
                    <a
                      href={
                        buildExplorerTxUrl(
                          resolvedConfig?.explorerUrl,
                          transferState.result.txHash,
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

            <div>
              <Button
                type="submit"
                variant="default"
                disabled={isSubmitting}
                aria-busy={transferState?.phase === 'running'}
              >
                {transferState?.phase === 'running' ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Mengirim Usulan...</span>
                  </>
                ) : (
                  <>
                    <ArrowRightLeft aria-hidden="true" />
                    <span>Inisiasi Transfer Ownership</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* UUPS Contract Upgrade Audit History (Active Owner only) */}
      {!isPendingOwnerOnly && (
        <div data-testid="uups-upgrade-history" className="border-t border-border/80 pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="size-5 text-primary" aria-hidden="true" />
              <div>
                <h3 className="text-lg font-medium text-ink">Riwayat Upgrade Kontrak UUPS</h3>
                <p className="text-xs text-muted-ink">
                  Jejak event <code className="font-mono">Upgraded</code> pada alamat{' '}
                  <code className="font-mono">ERC1967Proxy</code> (read-only audit).
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={isLoadingUpgrades || isFetchingUpgrades}
              aria-busy={isFetchingUpgrades}
              onClick={refetchUpgrades}
            >
              <RefreshCw className={cn(isFetchingUpgrades && 'animate-spin')} aria-hidden="true" />
              <span>{isFetchingUpgrades ? 'Memuat...' : 'Muat Ulang'}</span>
            </Button>
          </div>

          <div className="mt-5">
            {isLoadingUpgrades ? (
              <div className="flex flex-col gap-2" aria-busy="true">
                <Skeleton className="h-12 w-full" />
              </div>
            ) : upgradeLogsError ? (
              <ErrorBanner
                title="Gagal Membaca Riwayat Upgrade"
                message={upgradeLogsError.message}
                code={upgradeLogsError.code}
                onRetry={refetchUpgrades}
              />
            ) : upgradeEvents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-surface-soft px-6 py-6 text-center text-sm text-muted-ink">
                Belum ada event upgrade implementasi tercatat sejak blok deployment awal.
              </p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {upgradeEvents.map((ev) => {
                  const txLink = buildExplorerTxUrl(resolvedConfig?.explorerUrl, ev.txHash)
                  return (
                    <li
                      key={`${ev.txHash}-${ev.logIndex}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-canvas px-4 py-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="default">Implementasi Baru</Badge>
                          <code className="break-all font-mono text-ink">{ev.implementation}</code>
                        </div>
                        <p className="font-mono text-muted-ink tabular-nums">
                          Blok #{ev.blockNumber.toString()} · TX {ev.txHash}
                        </p>
                      </div>

                      {txLink && (
                        <Button asChild variant="outline">
                          <a href={txLink} target="_blank" rel="noopener noreferrer">
                            <span>Explorer</span>
                            <ExternalLink aria-hidden="true" />
                          </a>
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
