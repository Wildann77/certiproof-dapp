import { ExternalLink, FileSearch, RefreshCw, Search, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import {
  RevokeCertificateDialog,
  type RevokeCertificateTarget,
  type RevokeGatewayConfig,
} from '@/components/RevokeCertificateDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  type CertificateHistoryItem,
  type CertificateHistoryStatusFilter,
  filterCertificateHistory,
  summarizeCertificateHistory,
} from '@/components/useCertificateHistory'
import { buildExplorerTxUrl, formatUnixTimestamp, truncateHex } from '@/lib/format'
import type { Address, GatewayError, WalletGatewayPort } from '@/lib/gateway'
import { cn } from '@/lib/utils'

export interface CertificateHistoryViewProps {
  readonly title: string
  readonly description: string
  readonly items: readonly CertificateHistoryItem[]
  readonly isLoading: boolean
  readonly isFetching: boolean
  readonly error: GatewayError | null
  readonly config: RevokeGatewayConfig | null
  readonly actorAddress?: Address | null
  readonly walletGateway?: WalletGatewayPort
  readonly showIssuerColumn?: boolean
  readonly canRevoke?: boolean
  readonly revokeDisabledNotice?: string
  readonly emptyTitle?: string
  readonly emptyDescription?: string
  readonly onRefresh: () => void
  readonly testId?: string
  readonly className?: string
}

const FILTER_OPTIONS: readonly {
  readonly id: CertificateHistoryStatusFilter
  readonly label: string
}[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'VALID', label: 'VALID' },
  { id: 'EXPIRED', label: 'EXPIRED' },
  { id: 'REVOKED', label: 'REVOKED' },
]

function HistorySkeletonList() {
  return (
    <output
      aria-label="Memuat riwayat sertifikat"
      aria-busy="true"
      className="flex flex-col gap-3 rounded-xl border border-border bg-surface/65 p-6"
    >
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </output>
  )
}

/**
 * Shared responsive certificate history and audit list featuring status filters,
 * local search, manual refresh, desktop table + mobile stacked cards, and revocation modal.
 */
export function CertificateHistoryView({
  title,
  description,
  items,
  isLoading,
  isFetching,
  error,
  config,
  actorAddress,
  walletGateway,
  showIssuerColumn = false,
  canRevoke = true,
  revokeDisabledNotice,
  emptyTitle = 'Belum Ada Sertifikat Tercatat',
  emptyDescription = 'Sertifikat yang diterbitkan pada kontrak Proxy akan muncul di sini setelah transaksi terkonfirmasi.',
  onRefresh,
  testId = 'certificate-history-view',
  className,
}: CertificateHistoryViewProps) {
  const [statusFilter, setStatusFilter] = useState<CertificateHistoryStatusFilter>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [revokeTarget, setRevokeTarget] = useState<RevokeCertificateTarget | null>(null)

  const summary = useMemo(() => summarizeCertificateHistory(items), [items])
  const filteredItems = useMemo(
    () => filterCertificateHistory(items, statusFilter, searchQuery),
    [items, statusFilter, searchQuery],
  )

  const countByFilter = (id: CertificateHistoryStatusFilter) => {
    switch (id) {
      case 'ALL':
        return summary.total
      case 'VALID':
        return summary.valid
      case 'EXPIRED':
        return summary.expired
      case 'REVOKED':
        return summary.revoked
    }
  }

  const openRevokeFor = (item: CertificateHistoryItem) => {
    setRevokeTarget({
      certificateId: item.certificateId,
      documentHash: item.documentHash,
      issuer: item.issuer,
      recipientName: item.recipientName,
      courseTitle: item.courseTitle,
      issuerName: item.issuerName,
      status: item.status,
    })
  }

  return (
    <section data-testid={testId} className={cn('flex flex-col gap-6', className)}>
      <div className="rounded-xl border border-border bg-surface/65 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/80 pb-5">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
              {title}
            </h2>
            <p className="text-sm leading-relaxed text-body">{description}</p>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={isLoading || isFetching}
            aria-busy={isFetching}
            onClick={onRefresh}
          >
            <RefreshCw className={cn(isFetching && 'animate-spin')} aria-hidden="true" />
            <span>{isFetching ? 'Memuat Ulang...' : 'Muat Ulang'}</span>
          </Button>
        </div>

        {revokeDisabledNotice && (
          <div
            role="note"
            className="mt-5 flex items-start gap-2.5 rounded-lg border border-warning/35 bg-warning-soft/75 p-4 text-sm text-ink"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p>{revokeDisabledNotice}</p>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <fieldset className="m-0 flex flex-wrap items-center gap-2 border-0 p-0">
            <legend className="sr-only">Filter status</legend>
            {FILTER_OPTIONS.map((option) => {
              const isSelected = statusFilter === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setStatusFilter(option.id)}
                  className={cn(
                    'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30',
                    isSelected
                      ? 'border-primary bg-surface-strong text-ink'
                      : 'border-border bg-canvas text-muted-ink hover:border-primary/40 hover:text-ink',
                  )}
                >
                  <span>{option.label}</span>
                  <span className="rounded-full bg-surface px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ink">
                    {countByFilter(option.id)}
                  </span>
                </button>
              )
            })}
          </fieldset>

          <div className="relative w-full lg:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-ink"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Cari ID, penerima, atau program..."
              aria-label="Cari riwayat sertifikat"
              className="pl-10"
            />
          </div>
        </div>

        <div className="mt-6">
          {isLoading ? (
            <HistorySkeletonList />
          ) : error ? (
            <ErrorBanner
              title="Gagal Membaca Riwayat Sertifikat"
              message={error.message}
              code={error.code}
              onRetry={onRefresh}
              retryLabel="Coba Muat Ulang"
            />
          ) : items.length === 0 ? (
            <div
              data-testid="history-empty-state"
              className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-surface-soft px-6 py-10 text-center"
            >
              <FileSearch className="size-8 text-muted-ink" aria-hidden="true" />
              <h3 className="text-base font-medium text-ink">{emptyTitle}</h3>
              <p className="max-w-md text-sm text-muted-ink">{emptyDescription}</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div
              data-testid="history-filtered-empty"
              className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface-soft px-6 py-10 text-center"
            >
              <p className="text-sm text-body">
                Tidak ada sertifikat yang cocok dengan filter atau pencarian saat ini.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setStatusFilter('ALL')
                  setSearchQuery('')
                }}
              >
                Reset Filter
              </Button>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto rounded-xl border border-border bg-canvas md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-surface-soft text-[11px] font-semibold tracking-[0.08em] text-muted-ink uppercase">
                      <th scope="col" className="px-4 py-3">
                        ID
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Sertifikat &amp; Penerima
                      </th>
                      {showIssuerColumn && (
                        <th scope="col" className="px-4 py-3">
                          Issuer
                        </th>
                      )}
                      <th scope="col" className="px-4 py-3">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Waktu On-Chain
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/80">
                    {filteredItems.map((item) => {
                      const txLink = buildExplorerTxUrl(
                        config?.explorerUrl,
                        item.revokedTxHash ?? item.issuedTxHash,
                      )
                      const isRevocable = canRevoke && item.status !== 'REVOKED'

                      return (
                        <tr
                          key={item.certificateId.toString()}
                          data-testid={`history-row-${item.certificateId.toString()}`}
                          className="align-top transition-colors hover:bg-surface-soft/60"
                        >
                          <td className="px-4 py-4 font-mono text-xs font-medium text-ink tabular-nums">
                            #{item.certificateId.toString()}
                          </td>
                          <td className="px-4 py-4">
                            <p className="font-medium text-ink">{item.courseTitle}</p>
                            <p className="mt-0.5 text-xs text-body">
                              {item.recipientName} · {item.issuerName}
                            </p>
                            {item.status === 'REVOKED' && item.revocationReason && (
                              <p className="mt-1.5 text-xs text-error">
                                Alasan cabut: {item.revocationReason}
                              </p>
                            )}
                          </td>
                          {showIssuerColumn && (
                            <td className="px-4 py-4 font-mono text-xs text-body tabular-nums">
                              {truncateHex(item.issuer)}
                            </td>
                          )}
                          <td className="px-4 py-4">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-4 py-4 text-xs text-body tabular-nums">
                            <p>Terbit: {formatUnixTimestamp(item.issuedAt)}</p>
                            <p className="mt-0.5 text-muted-ink">
                              Berlaku:{' '}
                              {item.expiresAt === 0
                                ? 'Seumur hidup'
                                : formatUnixTimestamp(item.expiresAt)}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <Button asChild variant="outline" size="default">
                                <a href={`/verify?id=${item.certificateId.toString()}`}>
                                  <span>Verifikasi</span>
                                  <ExternalLink aria-hidden="true" />
                                </a>
                              </Button>

                              {txLink && (
                                <Button asChild variant="ghost" size="default">
                                  <a href={txLink} target="_blank" rel="noopener noreferrer">
                                    <span>Explorer</span>
                                    <ExternalLink aria-hidden="true" />
                                  </a>
                                </Button>
                              )}

                              {canRevoke && (
                                <Button
                                  type="button"
                                  variant={isRevocable ? 'destructive' : 'outline'}
                                  disabled={!isRevocable}
                                  onClick={() => openRevokeFor(item)}
                                >
                                  {item.status === 'REVOKED' ? 'Sudah Dicabut' : 'Cabut'}
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards */}
              <ul className="flex flex-col gap-3 md:hidden" aria-label={title}>
                {filteredItems.map((item) => {
                  const txLink = buildExplorerTxUrl(
                    config?.explorerUrl,
                    item.revokedTxHash ?? item.issuedTxHash,
                  )
                  const isRevocable = canRevoke && item.status !== 'REVOKED'

                  return (
                    <li
                      key={item.certificateId.toString()}
                      data-testid={`history-card-${item.certificateId.toString()}`}
                      className="flex flex-col gap-3 rounded-xl border border-border bg-canvas p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-medium text-ink tabular-nums">
                          Certificate #{item.certificateId.toString()}
                        </span>
                        <StatusBadge status={item.status} />
                      </div>

                      <div>
                        <h3 className="text-base font-medium text-ink">{item.courseTitle}</h3>
                        <p className="mt-0.5 text-sm text-body">
                          {item.recipientName} · {item.issuerName}
                        </p>
                        {showIssuerColumn && (
                          <p className="mt-1 font-mono text-xs text-muted-ink tabular-nums">
                            Issuer: {truncateHex(item.issuer)}
                          </p>
                        )}
                      </div>

                      {item.status === 'REVOKED' && item.revocationReason && (
                        <p className="rounded-md border border-error/25 bg-error-soft/60 px-3 py-2 text-xs text-error">
                          Alasan cabut: {item.revocationReason}
                        </p>
                      )}

                      <dl className="grid grid-cols-1 gap-1.5 border-y border-border/70 py-2.5 text-xs text-body tabular-nums">
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-ink">Terbit:</dt>
                          <dd>{formatUnixTimestamp(item.issuedAt)}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted-ink">Masa Berlaku:</dt>
                          <dd>
                            {item.expiresAt === 0
                              ? 'Seumur hidup'
                              : formatUnixTimestamp(item.expiresAt)}
                          </dd>
                        </div>
                      </dl>

                      <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap gap-2">
                          <Button asChild variant="outline" className="flex-1">
                            <a href={`/verify?id=${item.certificateId.toString()}`}>
                              <span>Verifikasi</span>
                              <ExternalLink aria-hidden="true" />
                            </a>
                          </Button>
                          {txLink && (
                            <Button asChild variant="ghost" className="flex-1">
                              <a href={txLink} target="_blank" rel="noopener noreferrer">
                                <span>Explorer</span>
                                <ExternalLink aria-hidden="true" />
                              </a>
                            </Button>
                          )}
                        </div>

                        {canRevoke && (
                          <Button
                            type="button"
                            variant={isRevocable ? 'destructive' : 'outline'}
                            disabled={!isRevocable}
                            onClick={() => openRevokeFor(item)}
                            className="w-full"
                          >
                            {item.status === 'REVOKED' ? 'Sudah Dicabut' : 'Cabut Sertifikat'}
                          </Button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      </div>

      <RevokeCertificateDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setRevokeTarget(null)
        }}
        certificate={revokeTarget}
        actorAddress={actorAddress}
        walletGateway={walletGateway}
        config={config ?? undefined}
      />
    </section>
  )
}
