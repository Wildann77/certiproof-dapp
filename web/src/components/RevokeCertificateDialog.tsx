import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ExternalLink, Loader2, ShieldAlert } from 'lucide-react'
import { type FormEvent, useEffect, useId, useState } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { StatusBadge } from '@/components/StatusBadge'
import { SIMPLE_TX_STEPS, TxStepper } from '@/components/TxStepper'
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
import {
  type PortalGatewayConfig,
  useResolvedGatewayClients,
} from '@/components/useResolvedGatewayClients'
import { buildExplorerTxUrl, getUtf8ByteLength, truncateHex } from '@/lib/format'
import {
  type Address,
  type Bytes32,
  type CertificateStatus,
  GatewayError,
  gatewayKeys,
  normalizeGatewayError,
  type TxExecutionResult,
  type WalletGatewayPort,
} from '@/lib/gateway'

export const MAX_REVOCATION_REASON_BYTES = 256

export interface RevokeCertificateTarget {
  readonly certificateId: bigint
  readonly documentHash: Bytes32
  readonly issuer: Address
  readonly recipientName: string
  readonly courseTitle: string
  readonly issuerName: string
  readonly status: CertificateStatus
}

export type RevokeGatewayConfig = PortalGatewayConfig

export interface RevokeCertificateDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly certificate: RevokeCertificateTarget | null
  readonly actorAddress?: Address | null
  readonly walletGateway?: WalletGatewayPort
  readonly config?: RevokeGatewayConfig
  readonly onSuccess?: (result: TxExecutionResult, certificateId: bigint) => void
}

/** Validates a public revocation reason against contract non-empty and 256-byte UTF-8 limits. */
export function validateRevocationReason(
  reason: string,
):
  | { readonly ok: true; readonly sanitized: string }
  | { readonly ok: false; readonly message: string } {
  const sanitized = reason.trim()
  if (!sanitized) {
    return { ok: false, message: 'Alasan pencabutan wajib diisi.' }
  }
  if (getUtf8ByteLength(sanitized) > MAX_REVOCATION_REASON_BYTES) {
    return {
      ok: false,
      message: `Alasan pencabutan melebihi batas maksimal ${MAX_REVOCATION_REASON_BYTES} byte UTF-8.`,
    }
  }
  return { ok: true, sanitized }
}

/**
 * Destructive confirmation modal executing `revokeCertificate(certificateId, reason)`
 * with UTF-8 byte validation, Wallet/Block stepper feedback, non-destructive error recovery,
 * and post-confirmation Explorer proof before manual dismissal.
 */
export function RevokeCertificateDialog({
  open,
  onOpenChange,
  certificate,
  actorAddress,
  walletGateway: injectedWalletGateway,
  config: injectedConfig,
  onSuccess,
}: RevokeCertificateDialogProps) {
  const queryClient = useQueryClient()
  const reasonInputId = useId()

  const {
    config,
    configError,
    walletGateway: resolvedWalletGateway,
  } = useResolvedGatewayClients({
    config: injectedConfig,
    walletGateway: injectedWalletGateway,
  })

  const [reason, setReason] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [txPhase, setTxPhase] = useState<'idle' | 'running' | 'success' | 'error'>('idle')
  const [txError, setTxError] = useState<GatewayError | null>(null)
  const [txResult, setTxResult] = useState<TxExecutionResult | null>(null)

  useEffect(() => {
    if (open) return
    setReason('')
    setFieldError(null)
    setTxPhase('idle')
    setTxError(null)
    setTxResult(null)
  }, [open])

  const revokeMutation = useMutation({
    mutationFn: async ({
      certificateId,
      sanitizedReason,
    }: {
      readonly certificateId: bigint
      readonly sanitizedReason: string
    }): Promise<TxExecutionResult> => {
      if (!resolvedWalletGateway) {
        throw (
          configError ??
          new GatewayError('CONFIG_INVALID', 'Konfigurasi Wallet Gateway belum siap.')
        )
      }
      return resolvedWalletGateway.revokeCertificate(certificateId, sanitizedReason)
    },
  })

  const isSubmitting = revokeMutation.isPending || txPhase === 'running'
  const reasonByteLength = getUtf8ByteLength(reason.trim())
  const explorerTxUrl = buildExplorerTxUrl(config?.explorerUrl, txResult?.txHash)

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isSubmitting) {
      return
    }
    onOpenChange(nextOpen)
  }

  const executeRevoke = async () => {
    if (!certificate) return
    setTxError(null)

    const validation = validateRevocationReason(reason)
    if (!validation.ok) {
      setFieldError(validation.message)
      return
    }

    setFieldError(null)
    setTxPhase('running')

    try {
      const result = await revokeMutation.mutateAsync({
        certificateId: certificate.certificateId,
        sanitizedReason: validation.sanitized,
      })

      setTxPhase('success')
      setTxResult(result)

      if (config) {
        const invalidations: Promise<void>[] = [
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.verifyById(
              config.chainId,
              config.contractAddress,
              certificate.certificateId,
            ),
          }),
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.verifyByHash(
              config.chainId,
              config.contractAddress,
              certificate.documentHash,
            ),
          }),
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.logsRoot(config.chainId, config.contractAddress),
          }),
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.logsRoot(
              config.chainId,
              config.contractAddress,
              certificate.issuer,
            ),
          }),
        ]

        if (actorAddress && actorAddress.toLowerCase() !== certificate.issuer.toLowerCase()) {
          invalidations.push(
            queryClient.invalidateQueries({
              queryKey: gatewayKeys.logsRoot(config.chainId, config.contractAddress, actorAddress),
            }),
          )
        }

        await Promise.allSettled(invalidations)
      }

      onSuccess?.(result, certificate.certificateId)
    } catch (error) {
      setTxPhase('error')
      setTxError(normalizeGatewayError(error))
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void executeRevoke()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={!isSubmitting}
        data-testid="revoke-certificate-dialog"
        className="max-w-xl"
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            {certificate && (
              <StatusBadge status={txPhase === 'success' ? 'REVOKED' : certificate.status} />
            )}
            {certificate && (
              <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-xs text-ink tabular-nums">
                ID #{certificate.certificateId.toString()}
              </span>
            )}
          </div>
          <DialogTitle className="font-display text-2xl font-normal tracking-tight">
            {txPhase === 'success'
              ? 'Sertifikat Berhasil Dicabut Permanen'
              : 'Cabut Sertifikat On-Chain'}
          </DialogTitle>
          <DialogDescription>
            {txPhase === 'success'
              ? 'Status sertifikat telah berubah menjadi REVOKED pada kontrak Proxy dan tercatat di audit log.'
              : 'Pencabutan bersifat permanen di blockchain. Seluruh verifikasi berikutnya akan menampilkan status REVOKED beserta alasan yang Anda tulis.'}
          </DialogDescription>
        </DialogHeader>

        {certificate && (
          <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-surface-soft p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                Penerima
              </dt>
              <dd className="mt-0.5 font-medium text-ink">{certificate.recipientName}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                Penerbit
              </dt>
              <dd className="mt-0.5 text-body">
                {certificate.issuerName}{' '}
                <span className="font-mono text-xs text-muted-ink">
                  ({truncateHex(certificate.issuer)})
                </span>
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                Judul Program
              </dt>
              <dd className="mt-0.5 font-medium text-ink">{certificate.courseTitle}</dd>
            </div>
          </dl>
        )}

        {txPhase === 'success' && txResult ? (
          <div data-testid="revoke-success-state" className="flex flex-col gap-4">
            <div className="flex items-start gap-3 rounded-lg border border-success/35 bg-success-soft/70 p-4 text-sm text-ink">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <p className="font-medium">
                  Transaksi pencabutan terkonfirmasi pada blok #{txResult.blockNumber.toString()}.
                </p>
                <p className="break-all font-mono text-xs text-body">{txResult.txHash}</p>
              </div>
            </div>

            <DialogFooter>
              {explorerTxUrl && (
                <Button asChild variant="outline">
                  <a href={explorerTxUrl} target="_blank" rel="noopener noreferrer">
                    <span>Lihat di Block Explorer</span>
                    <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              )}
              <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
                Tutup
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-error/30 bg-error-soft/65 p-3.5 text-xs leading-relaxed text-body">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-error" aria-hidden="true" />
              <p>
                Alasan pencabutan bersifat publik dan permanen. Jangan sertakan data pribadi
                sensitif di luar keperluan audit.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={reasonInputId}>Alasan Pencabutan</Label>
                <span className="font-mono text-xs text-muted-ink tabular-nums">
                  {reasonByteLength}/{MAX_REVOCATION_REASON_BYTES} byte
                </span>
              </div>
              <Input
                id={reasonInputId}
                name="revocationReason"
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value)
                  if (fieldError) setFieldError(null)
                }}
                placeholder="Contoh: Kesalahan input nama penerima pada batch 2026"
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? `${reasonInputId}-err` : undefined}
              />
              {fieldError && (
                <p id={`${reasonInputId}-err`} className="text-xs text-error">
                  {fieldError}
                </p>
              )}
            </div>

            {txPhase !== 'idle' && (
              <TxStepper
                steps={SIMPLE_TX_STEPS}
                activeStepIndex={txPhase === 'running' ? 0 : 1}
                status={txPhase === 'running' ? 'running' : 'error'}
                errorStepIndex={txPhase === 'error' ? 0 : undefined}
                statusMessage={
                  txPhase === 'running'
                    ? 'Menunggu tanda tangan Wallet dan konfirmasi blok untuk pencabutan...'
                    : txError?.message
                }
              />
            )}

            {txError && (
              <ErrorBanner
                title="Pencabutan Sertifikat Gagal"
                message={txError.message}
                code={txError.code}
                onRetry={() => void executeRevoke()}
                retryLabel="Coba Cabut Lagi"
                onDismiss={() => {
                  setTxError(null)
                  setTxPhase('idle')
                }}
              />
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    <span>Memproses Pencabutan...</span>
                  </>
                ) : (
                  <span>Cabut Sertifikat Permanen</span>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
