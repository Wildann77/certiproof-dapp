import { Check, Copy, ExternalLink, Loader2, Search, Shield } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export type TxLookupState = 'idle' | 'loading' | 'loaded' | 'error'

export interface ProofInspectorProps {
  readonly documentHash?: string | null
  readonly certificateId?: bigint | string | null
  readonly issuerAddress?: string | null
  readonly contractAddress?: string | null
  readonly blockNumber?: bigint | number | string | null
  readonly txHash?: string | null
  readonly secondaryTxHash?: string | null
  readonly secondaryTxLabel?: string
  readonly txLookupState?: TxLookupState
  readonly txLookupError?: string | null
  readonly onLookupTx?: () => void
  readonly explorerUrl?: string
  readonly title?: string
  readonly isDemo?: boolean
  readonly className?: string
}

interface HexProofRow {
  readonly label: string
  readonly value: string
  readonly explorerHref: string | null
  readonly explorerLabel: string
}

async function copyTextToClipboard(value: string): Promise<boolean> {
  if (!navigator.clipboard?.writeText) {
    return false
  }
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

function resolveExplorerLink(
  explorerUrl: string | undefined,
  segment: 'address' | 'tx',
  value?: string | null,
): string | null {
  const base = explorerUrl?.trim().replace(/\/+$/, '')
  if (!base || !value?.startsWith('0x')) {
    return null
  }
  return `${base}/${segment}/${value}`
}

/** Dark cryptographic surface displaying raw SHA-256 hashes, IDs, and Block Explorer links. */
export function ProofInspector({
  documentHash,
  certificateId,
  issuerAddress,
  contractAddress,
  blockNumber,
  txHash,
  secondaryTxHash,
  secondaryTxLabel = 'REVOCATION TRANSACTION HASH',
  txLookupState = 'idle',
  txLookupError,
  onLookupTx,
  explorerUrl,
  title = 'Cryptographic Proof Inspector',
  isDemo = false,
  className,
}: ProofInspectorProps) {
  const [copiedHash, setCopiedHash] = useState(false)

  useEffect(() => {
    if (!copiedHash) return
    const timer = window.setTimeout(() => setCopiedHash(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedHash])

  const handleCopyHash = async () => {
    if (!documentHash) return
    if (await copyTextToClipboard(documentHash)) {
      setCopiedHash(true)
    }
  }

  const hexRows: HexProofRow[] = [
    {
      label: 'ISSUER ADDRESS',
      value: issuerAddress,
      segment: 'address' as const,
      explorerLabel: 'Explorer',
    },
    {
      label: 'ERC1967PROXY CONTRACT',
      value: contractAddress,
      segment: 'address' as const,
      explorerLabel: 'Lihat Kontrak',
    },
    {
      label: 'TRANSACTION HASH',
      value: txHash,
      segment: 'tx' as const,
      explorerLabel: 'Block Explorer',
    },
    {
      label: secondaryTxLabel,
      value: secondaryTxHash,
      segment: 'tx' as const,
      explorerLabel: 'Block Explorer',
    },
  ].flatMap((row) =>
    row.value
      ? [
          {
            label: row.label,
            value: row.value,
            explorerHref: resolveExplorerLink(explorerUrl, row.segment, row.value),
            explorerLabel: row.explorerLabel,
          },
        ]
      : [],
  )

  return (
    <section
      aria-label={title}
      className={cn('rounded-xl border border-border bg-surface-dark p-6 text-on-dark', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-dark-elevated pb-4">
        <div className="flex items-center gap-2">
          <Shield className="size-4 text-coral" aria-hidden="true" />
          <h3 className="text-sm font-medium tracking-wide text-on-dark">{title}</h3>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-dark-accent-teal">
          <span
            className={cn(
              'size-2 rounded-full',
              isDemo
                ? 'bg-warning shadow-[0_0_8px_var(--warning)]'
                : 'bg-dark-success shadow-[0_0_8px_var(--emerald-glow)]',
            )}
            aria-hidden="true"
          />
          {isDemo ? 'Simulasi Demo (Non-Chain)' : 'Verifikasi Kriptografis'}
        </span>
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {documentHash && (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-on-dark-soft uppercase">
                DOCUMENT HASH (SHA-256)
              </span>
              <Button
                type="button"
                size="sm"
                onClick={handleCopyHash}
                className="min-h-8 border border-surface-dark-elevated bg-surface-dark-elevated px-3 text-xs text-on-dark hover:bg-surface-dark-soft"
              >
                {copiedHash ? (
                  <>
                    <Check className="size-3.5 text-dark-success" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5 text-coral" aria-hidden="true" />
                    <span>Salin Hash</span>
                  </>
                )}
              </Button>
            </div>
            <div className="rounded-md border border-surface-dark-elevated bg-surface-dark-soft p-3">
              <code className="block break-all font-mono text-[13px] leading-[1.55] text-on-dark">
                {documentHash}
              </code>
            </div>
            <span className="sr-only" aria-live="polite">
              {copiedHash ? 'Hash dokumen berhasil disalin ke clipboard.' : ''}
            </span>
          </div>
        )}

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {certificateId !== undefined && certificateId !== null && (
            <div className="rounded-md border border-surface-dark-elevated bg-surface-dark-soft p-3">
              <dt className="text-[11px] font-semibold tracking-[0.08em] text-on-dark-soft uppercase">
                CERTIFICATE ID
              </dt>
              <dd className="mt-1 font-mono text-[13px] text-on-dark">
                #{certificateId.toString()}
              </dd>
            </div>
          )}

          {blockNumber !== undefined && blockNumber !== null && (
            <div className="rounded-md border border-surface-dark-elevated bg-surface-dark-soft p-3">
              <dt className="text-[11px] font-semibold tracking-[0.08em] text-on-dark-soft uppercase">
                BLOCK NUMBER
              </dt>
              <dd className="mt-1 font-mono text-[13px] text-on-dark">{blockNumber.toString()}</dd>
            </div>
          )}

          {hexRows.map((row) => (
            <div
              key={row.label}
              className="rounded-md border border-surface-dark-elevated bg-surface-dark-soft p-3 sm:col-span-2"
            >
              <dt className="text-[11px] font-semibold tracking-[0.08em] text-on-dark-soft uppercase">
                {row.label}
              </dt>
              <dd className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <code className="break-all font-mono text-[13px] text-on-dark">{row.value}</code>
                {row.explorerHref && (
                  <a
                    href={row.explorerHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-6 items-center gap-1 text-xs font-medium text-coral underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30"
                  >
                    <span>{row.explorerLabel}</span>
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                )}
              </dd>
            </div>
          ))}
        </dl>

        {onLookupTx && !txHash && (
          <div className="flex flex-col gap-2 border-t border-surface-dark-elevated pt-4">
            {txLookupState === 'error' && txLookupError && (
              <p role="alert" className="text-xs text-accent-amber">
                {txLookupError}
              </p>
            )}
            {txLookupState === 'loaded' ? (
              <p className="text-xs text-on-dark-soft">
                Bukti transaksi tidak ditemukan pada rentang log kontrak saat ini.
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-on-dark-soft">
                  Opsional: pindai event log kontrak untuk mengambil TX hash &amp; nomor blok.
                </p>
                <Button
                  type="button"
                  size="sm"
                  disabled={txLookupState === 'loading'}
                  aria-busy={txLookupState === 'loading'}
                  onClick={onLookupTx}
                  className="min-h-11 border border-surface-dark-elevated bg-surface-dark-elevated px-3.5 text-xs text-on-dark hover:bg-surface-dark-soft"
                >
                  {txLookupState === 'loading' ? (
                    <>
                      <Loader2 className="size-3.5 animate-spin text-coral" aria-hidden="true" />
                      <span>Memindai Log TX...</span>
                    </>
                  ) : (
                    <>
                      <Search className="size-3.5 text-coral" aria-hidden="true" />
                      <span>
                        {txLookupState === 'error'
                          ? 'Coba Lagi Cari TX'
                          : 'Cari Bukti TX (getLogs)'}
                      </span>
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
