import { ClockAlert, FileCheck2, Info, QrCode, ShieldAlert } from 'lucide-react'
import { ProofInspector } from '@/components/ProofInspector'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import type { VerificationResult } from '@/lib/gateway/public'
import type { HexBytes32 } from '@/lib/hasher'
import { cn } from '@/lib/utils'
import type { TxProofControls, VerifyGatewayConfig, VerifyMode } from './useVerifyCertificate'

export interface CertificateResultCardProps {
  readonly mode: VerifyMode
  readonly result: VerificationResult
  readonly computedHash?: HexBytes32 | null
  readonly searchedId?: bigint | null
  readonly config?: VerifyGatewayConfig | null
  readonly txProof?: TxProofControls
  readonly isDemo?: boolean
  readonly demoBlockNumber?: bigint | null
  readonly demoTxHash?: string | null
  readonly className?: string
}

function formatUnixTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '-'
  }
  const formatted = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(seconds * 1000))
  return `${formatted} WIB`
}

/**
 * Displays verification outcome (`VALID | REVOKED | EXPIRED | NOT_FOUND`),
 * crisp editorial File-vs-ID scope guidance, and the dark ProofInspector side-by-side on desktop.
 */
export function CertificateResultCard({
  mode,
  result,
  computedHash,
  searchedId,
  config,
  txProof,
  isDemo = false,
  demoBlockNumber,
  demoTxHash,
  className,
}: CertificateResultCardProps) {
  const { status, certificate } = result
  const isNotFound = status === 'NOT_FOUND' || certificate === null

  return (
    <div
      data-testid="verification-result"
      data-status={status}
      data-mode={mode}
      className={cn(
        'grid grid-cols-1 gap-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-200 ease-out lg:grid-cols-12',
        className,
      )}
    >
      <Card className="bg-surface lg:col-span-7">
        <CardHeader className="gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge status={status} />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-soft px-3 py-1 text-xs font-medium text-muted-ink">
              {mode === 'file' ? (
                <>
                  <FileCheck2 className="size-3.5 text-accent" aria-hidden="true" />
                  <span>Verifikasi Integritas File</span>
                </>
              ) : (
                <>
                  <QrCode className="size-3.5 text-accent" aria-hidden="true" />
                  <span>Verifikasi Catatan ID / QR</span>
                </>
              )}
            </span>
          </div>

          {isNotFound ? (
            <h2 className="font-display text-[26px] leading-[1.15] font-normal tracking-[-0.015em] text-ink sm:text-[34px]">
              {mode === 'file'
                ? 'Sidik Jari Dokumen Tidak Ditemukan'
                : 'Catatan Sertifikat Tidak Ditemukan'}
            </h2>
          ) : (
            <h2 className="font-display text-[26px] leading-[1.15] font-normal tracking-[-0.015em] text-ink sm:text-[34px]">
              {certificate.courseTitle}
            </h2>
          )}
        </CardHeader>

        <CardContent className="flex flex-col gap-5">
          {isDemo && (
            <div
              role="note"
              data-testid="demo-simulation-banner"
              className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning-soft/80 px-3.5 py-2.5 text-xs leading-relaxed text-ink"
            >
              <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              <p>
                <strong className="font-semibold">Simulasi Demo Interaktif:</strong> Hash SHA-256
                dihitung asli dari file sampel di browser Anda, sedangkan metadata, nomor blok, dan
                transaction hash berikut adalah data contoh simulasi (bukan transaksi produksi).
              </p>
            </div>
          )}

          {mode === 'id' ? (
            <div
              role="note"
              className="flex items-start gap-2.5 border-y border-border/80 py-3 text-xs leading-relaxed text-muted-ink sm:text-[13px]"
            >
              <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
              <p>
                Pemeriksaan via Certificate ID / QR hanya membaca catatan status di blockchain dan{' '}
                <strong className="font-medium text-ink">
                  tidak memvalidasi kecocokan byte file fisik
                </strong>{' '}
                yang mungkin Anda pegang.
              </p>
            </div>
          ) : (
            !isNotFound && (
              <div
                role="note"
                className="flex items-start gap-2.5 border-y border-border/80 py-3 text-xs leading-relaxed text-muted-ink sm:text-[13px]"
              >
                <FileCheck2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                <p>
                  Hash SHA-256 file Anda identik byte-demi-byte dengan dokumen yang didaftarkan pada
                  kontrak aktif.
                </p>
              </div>
            )
          )}

          {isNotFound ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-soft p-5 text-sm leading-relaxed text-body">
              <p>
                {mode === 'file'
                  ? 'Hash SHA-256 dari dokumen yang dipilih tidak cocok dengan catatan sertifikat mana pun pada kontrak aktif. Perubahan satu byte, metadata PDF, atau kompresi ulang menghasilkan hash berbeda.'
                  : `Certificate ID #${searchedId?.toString() ?? '-'} belum terdaftar pada kontrak aktif.`}
              </p>
              <p className="border-t border-border/70 pt-3 text-xs text-muted-ink">
                Catatan interpretasi: Status NOT_FOUND tidak secara otomatis berarti pemalsuan;
                status ini hanya menyatakan bahwa hash atau ID tidak ditemukan pada kontrak yang
                diperiksa.
              </p>
            </div>
          ) : (
            <>
              {status === 'REVOKED' && (
                <div
                  role="alert"
                  className="flex flex-col gap-3.5 rounded-lg border border-error/30 bg-error-soft/75 p-4 sm:p-5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-error/15 text-error">
                      <ShieldAlert className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-error">Sertifikat Telah Dicabut</p>
                      <p className="text-xs text-body">
                        Catatan ini dibatalkan secara permanen di Smart Contract.
                      </p>
                    </div>
                  </div>

                  <dl className="grid grid-cols-1 gap-3 border-t border-error/20 pt-3.5 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                        ALASAN PENCABUTAN
                      </dt>
                      <dd className="mt-1 font-medium text-ink">{certificate.revocationReason}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                        WAKTU PENCABUTAN
                      </dt>
                      <dd className="mt-1 font-mono text-[13px] tabular-nums text-ink">
                        {formatUnixTimestamp(certificate.revokedAt)}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}

              {status === 'EXPIRED' && (
                <div
                  role="note"
                  className="flex items-start gap-3 rounded-lg border border-warning/30 bg-warning-soft/75 p-4 text-sm text-body"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-warning/15 text-warning">
                    <ClockAlert className="size-4" aria-hidden="true" />
                  </span>
                  <p className="leading-relaxed">
                    Sertifikat terdaftar di blockchain, tetapi masa berlakunya telah berakhir pada{' '}
                    <span className="font-mono text-[13px] font-medium tabular-nums text-ink">
                      {formatUnixTimestamp(certificate.expiresAt)}
                    </span>
                    .
                  </p>
                </div>
              )}

              <dl className="grid grid-cols-1 gap-5 pt-1 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                    NAMA PENERIMA
                  </dt>
                  <dd className="mt-1 text-base font-medium text-ink">
                    {certificate.recipientName}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                    INSTITUSI PENERBIT
                  </dt>
                  <dd className="mt-1 text-base font-medium text-ink">{certificate.issuerName}</dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                    TANGGAL TERBIT ON-CHAIN
                  </dt>
                  <dd className="mt-1 text-sm tabular-nums text-body">
                    {formatUnixTimestamp(certificate.issuedAt)}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-medium tracking-[0.08em] text-muted-ink uppercase">
                    MASA BERLAKU
                  </dt>
                  <dd className="mt-1 text-sm tabular-nums text-body">
                    {certificate.expiresAt === 0
                      ? 'Tidak Ada (Seumur Hidup)'
                      : formatUnixTimestamp(certificate.expiresAt)}
                  </dd>
                </div>
              </dl>

              {status === 'VALID' && (
                <p className="border-t border-border-soft pt-3.5 text-xs leading-relaxed text-muted-ink">
                  Status VALID menunjukkan catatan sertifikat terdaftar, belum dicabut, dan masih
                  dalam masa berlaku. Status ini bukan bukti independen atas kebenaran informasi di
                  dunia nyata.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <div className="lg:col-span-5">
        <ProofInspector
          documentHash={certificate?.documentHash ?? computedHash ?? null}
          certificateId={certificate?.certificateId ?? searchedId ?? null}
          issuerAddress={certificate?.issuer ?? null}
          contractAddress={config?.contractAddress ?? null}
          blockNumber={
            isDemo ? (demoBlockNumber ?? null) : (txProof?.proof?.issuedBlockNumber ?? null)
          }
          txHash={isDemo ? (demoTxHash ?? null) : (txProof?.proof?.issuedTxHash ?? null)}
          secondaryTxHash={isDemo ? null : (txProof?.proof?.revokedTxHash ?? null)}
          txLookupState={!isDemo && certificate && txProof ? txProof.state : undefined}
          txLookupError={!isDemo && certificate && txProof ? txProof.error : undefined}
          onLookupTx={!isDemo && certificate && txProof ? txProof.lookup : undefined}
          explorerUrl={isDemo ? undefined : config?.explorerUrl}
          isDemo={isDemo}
        />
      </div>
    </div>
  )
}
