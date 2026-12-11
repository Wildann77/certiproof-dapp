import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePlus2,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react'
import { type FormEvent, useEffect, useId, useState } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { FileDropzone } from '@/components/FileDropzone'
import { ProofInspector } from '@/components/ProofInspector'
import { QrCodeViewer } from '@/components/QrCodeViewer'
import { StatusBadge } from '@/components/StatusBadge'
import { ISSUE_TX_STEPS, TxStepper } from '@/components/TxStepper'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  getUtf8ByteLength,
  type IssueCertificateDeps,
  MAX_COURSE_TITLE_BYTES,
  MAX_ISSUER_NAME_BYTES,
  MAX_RECIPIENT_NAME_BYTES,
  useIssueCertificate,
} from './useIssueCertificate'

export interface IssueCertificateFormProps extends IssueCertificateDeps {
  readonly className?: string
}

function formatExpirationPreview(expiresAt: number): string {
  if (!expiresAt) return 'Tanpa batas kedaluwarsa'
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(expiresAt * 1000))
}

function resolveTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Issuer certificate issuance workbench covering local SHA-256 hashing,
 * eager duplicate pre-check, UTF-8 byte-bounded metadata, mandatory privacy consent,
 * 4-step TxStepper feedback, and post-issuance QR + ProofInspector output.
 */
export function IssueCertificateForm({
  publicGateway,
  walletGateway,
  config,
  issuerAddress,
  baseOrigin,
  className,
}: IssueCertificateFormProps) {
  const formId = useId()
  const recipientInputId = `${formId}-recipient`
  const courseInputId = `${formId}-course`
  const issuerInputId = `${formId}-issuer`
  const expirationToggleId = `${formId}-has-expiration`
  const expirationDateId = `${formId}-expiration-date`
  const privacyCheckboxId = `${formId}-privacy`

  const [copiedUrl, setCopiedUrl] = useState(false)

  useEffect(() => {
    if (!copiedUrl) return
    const timer = window.setTimeout(() => setCopiedUrl(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedUrl])

  const {
    config: resolvedConfig,
    configError,
    values,
    fieldErrors,
    updateField,
    selectedFile,
    fileError,
    isHashing,
    hashResult,
    selectFile,
    clearFile,
    precheckStatus,
    duplicateCertificate,
    precheckError,
    retryPrecheck,
    txPhase,
    activeStepIndex,
    errorStepIndex,
    statusMessage,
    txError,
    isSubmitting,
    issuedCertificate,
    submit,
    resetAll,
    dismissTxError,
  } = useIssueCertificate({
    publicGateway,
    walletGateway,
    config,
    issuerAddress,
    baseOrigin,
  })

  if (configError) {
    return (
      <ErrorBanner
        title="Konfigurasi Gateway Belum Lengkap"
        message={configError.message}
        code={configError.code}
        className={className}
      />
    )
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit()
  }

  const handleCopyVerifyUrl = async () => {
    if (!issuedCertificate?.verifyUrl || !navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(issuedCertificate.verifyUrl)
      setCopiedUrl(true)
    } catch {
      // Ignore clipboard permission denials gracefully.
    }
  }

  if (issuedCertificate) {
    return (
      <section
        data-testid="issue-success-panel"
        className={cn(
          'flex flex-col gap-6 animate-in fade-in-0 slide-in-from-bottom-2 duration-200 ease-out',
          className,
        )}
      >
        <div className="rounded-xl border border-border bg-surface/65 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status="VALID" />
              {issuedCertificate.certificateId !== null && (
                <span className="rounded-full border border-border bg-canvas px-3 py-1 font-mono text-xs font-medium text-ink tabular-nums">
                  Certificate ID #{issuedCertificate.certificateId.toString()}
                </span>
              )}
            </div>

            <Button type="button" variant="outline" onClick={resetAll}>
              <RotateCcw aria-hidden="true" />
              <span>Terbitkan Sertifikat Lain</span>
            </Button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-5 lg:col-span-7">
              <div>
                <p className="text-xs font-semibold tracking-[0.08em] text-muted-ink uppercase">
                  Sertifikat Tercatat On-Chain
                </p>
                <h2 className="mt-1 font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
                  {issuedCertificate.courseTitle}
                </h2>
                <p className="mt-2 text-sm text-body">
                  Diterbitkan untuk{' '}
                  <strong className="text-ink">{issuedCertificate.recipientName}</strong> oleh{' '}
                  <strong className="text-ink">{issuedCertificate.issuerName}</strong>.
                </p>
              </div>

              <dl className="grid grid-cols-1 gap-4 border-y border-border/80 py-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-muted-ink">Nama Penerima</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {issuedCertificate.recipientName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-ink">Lembaga Penerbit</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">
                    {issuedCertificate.issuerName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-ink">Masa Berlaku</dt>
                  <dd className="mt-1 text-sm text-body">
                    {formatExpirationPreview(issuedCertificate.expiresAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted-ink">Block Confirmation</dt>
                  <dd className="mt-1 font-mono text-sm text-ink tabular-nums">
                    #{issuedCertificate.blockNumber.toString()}
                  </dd>
                </div>
              </dl>

              {issuedCertificate.verifyUrl && issuedCertificate.verifyPath && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-medium text-muted-ink">
                    Tautan Verifikasi Publik
                  </span>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <code className="flex-1 break-all rounded-md border border-border bg-canvas px-3 py-2.5 font-mono text-xs text-ink">
                      {issuedCertificate.verifyUrl}
                    </code>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button type="button" variant="secondary" onClick={handleCopyVerifyUrl}>
                        {copiedUrl ? (
                          <>
                            <Check className="text-success" aria-hidden="true" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy aria-hidden="true" />
                            <span>Salin Tautan</span>
                          </>
                        )}
                      </Button>
                      <Button asChild variant="outline">
                        <a href={issuedCertificate.verifyPath}>
                          <span>Buka Verifikasi</span>
                          <ExternalLink aria-hidden="true" />
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              <ProofInspector
                documentHash={issuedCertificate.documentHash}
                certificateId={issuedCertificate.certificateId}
                issuerAddress={issuedCertificate.issuerAddress}
                contractAddress={resolvedConfig?.contractAddress}
                blockNumber={issuedCertificate.blockNumber}
                txHash={issuedCertificate.txHash}
                explorerUrl={resolvedConfig?.explorerUrl}
              />
            </div>

            <div className="flex flex-col gap-4 lg:col-span-5">
              {issuedCertificate.verifyUrl ? (
                <QrCodeViewer
                  value={issuedCertificate.verifyUrl}
                  certificateId={issuedCertificate.certificateId ?? undefined}
                  title={`QR Verifikasi Sertifikat #${issuedCertificate.certificateId?.toString() ?? ''}`}
                />
              ) : (
                <div className="rounded-lg border border-border bg-canvas p-5 text-sm text-body">
                  Transaksi berhasil dikonfirmasi, namun `certificateId` tidak terbaca dari event
                  log receipt. Periksa tautan transaksi di Proof Inspector.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    )
  }

  const dropzoneStatus = fileError ? 'error' : isHashing ? 'hashing' : hashResult ? 'ready' : 'idle'
  const recipientBytes = getUtf8ByteLength(values.recipientName.trim())
  const courseBytes = getUtf8ByteLength(values.courseTitle.trim())
  const issuerBytes = getUtf8ByteLength(values.issuerName.trim())

  const showStepper = isHashing || txPhase !== 'idle'
  const stepperStatus =
    isHashing || txPhase === 'running'
      ? 'running'
      : txPhase === 'error'
        ? 'error'
        : txPhase === 'success'
          ? 'success'
          : 'idle'

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      data-testid="issue-certificate-form"
      className={cn('flex flex-col gap-6', className)}
    >
      <div className="max-w-2xl space-y-1.5 border-b border-border/80 pb-5">
        <h2 className="font-display text-2xl font-normal tracking-tight text-ink sm:text-3xl">
          Terbitkan Sertifikat
        </h2>
        <p className="text-sm leading-relaxed text-body">
          Hitung hash SHA-256 dokumen secara lokal di browser, lalu catat metadata publiknya ke
          kontrak Proxy.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-surface/55 p-6 sm:p-8">
        <div className="flex flex-col gap-6">
          <FileDropzone
            label="1. File Sertifikat Asli (PDF, PNG, atau JPG — Maks 10 MB)"
            fileName={selectedFile?.fileName}
            fileSize={selectedFile?.fileSize}
            status={dropzoneStatus}
            error={fileError ?? fieldErrors.file}
            disabled={isSubmitting}
            onFileSelect={(file) => void selectFile(file)}
            onClear={clearFile}
          />

          {hashResult && (
            <div
              data-testid="issue-hash-preview"
              className="flex flex-col gap-3 rounded-lg border border-border bg-surface-dark p-4 text-on-dark"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-[0.08em] text-on-dark-soft uppercase">
                  Pratinjau SHA-256 Dokumen (Lokal)
                </span>

                {precheckStatus === 'checking' && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-on-dark-soft">
                    <Loader2 className="size-3.5 animate-spin text-coral" aria-hidden="true" />
                    Memeriksa duplikasi di blockchain...
                  </span>
                )}

                {precheckStatus === 'available' && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-dark-success">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    Hash unik — siap didaftarkan
                  </span>
                )}

                {precheckStatus === 'duplicate' && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-amber">
                    <AlertTriangle className="size-3.5" aria-hidden="true" />
                    Hash sudah terdaftar
                  </span>
                )}
              </div>

              <code className="break-all rounded-md border border-surface-dark-elevated bg-surface-dark-soft px-3 py-2.5 font-mono text-xs leading-relaxed text-on-dark sm:text-[13px]">
                {hashResult.hash}
              </code>

              {precheckStatus === 'duplicate' && duplicateCertificate && (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-dark-elevated pt-3 text-xs text-accent-amber"
                >
                  <span>
                    Dokumen ini sudah terdaftar pada sertifikat{' '}
                    <strong className="font-mono">
                      #{duplicateCertificate.certificateId.toString()}
                    </strong>{' '}
                    ({duplicateCertificate.recipientName}). Penerbitan duplikat diblokir sebelum
                    meminta tanda tangan Wallet.
                  </span>
                  <a
                    href={`/verify?id=${duplicateCertificate.certificateId.toString()}`}
                    className="inline-flex items-center gap-1 font-medium text-coral underline-offset-4 hover:underline"
                  >
                    <span>Lihat Sertifikat</span>
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}

              {precheckStatus === 'error' && precheckError && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-dark-elevated pt-3 text-xs text-accent-amber">
                  <span>Pra-cek duplikasi RPC gagal: {precheckError.message}</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={retryPrecheck}
                    className="min-h-8 text-xs"
                  >
                    Coba Cek Ulang
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 border-t border-border/80 pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={recipientInputId}>Nama Penerima</Label>
                <span className="font-mono text-xs text-muted-ink tabular-nums">
                  {recipientBytes}/{MAX_RECIPIENT_NAME_BYTES} byte
                </span>
              </div>
              <Input
                id={recipientInputId}
                name="recipientName"
                value={values.recipientName}
                onChange={(event) => updateField('recipientName', event.target.value)}
                placeholder="Contoh: Siti Rahmawati"
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.recipientName)}
                aria-describedby={fieldErrors.recipientName ? `${recipientInputId}-err` : undefined}
              />
              {fieldErrors.recipientName && (
                <p id={`${recipientInputId}-err`} className="text-xs text-error">
                  {fieldErrors.recipientName}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={issuerInputId}>Nama Lembaga Penerbit</Label>
                <span className="font-mono text-xs text-muted-ink tabular-nums">
                  {issuerBytes}/{MAX_ISSUER_NAME_BYTES} byte
                </span>
              </div>
              <Input
                id={issuerInputId}
                name="issuerName"
                value={values.issuerName}
                onChange={(event) => updateField('issuerName', event.target.value)}
                placeholder="Contoh: Akademi Kriptografi Nusantara"
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.issuerName)}
                aria-describedby={fieldErrors.issuerName ? `${issuerInputId}-err` : undefined}
              />
              {fieldErrors.issuerName && (
                <p id={`${issuerInputId}-err`} className="text-xs text-error">
                  {fieldErrors.issuerName}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={courseInputId}>Judul Program / Sertifikat</Label>
                <span className="font-mono text-xs text-muted-ink tabular-nums">
                  {courseBytes}/{MAX_COURSE_TITLE_BYTES} byte
                </span>
              </div>
              <Input
                id={courseInputId}
                name="courseTitle"
                value={values.courseTitle}
                onChange={(event) => updateField('courseTitle', event.target.value)}
                placeholder="Contoh: Bootcamp Smart Contract Security 2026"
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.courseTitle)}
                aria-describedby={fieldErrors.courseTitle ? `${courseInputId}-err` : undefined}
              />
              {fieldErrors.courseTitle && (
                <p id={`${courseInputId}-err`} className="text-xs text-error">
                  {fieldErrors.courseTitle}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:col-span-2">
              <div className="flex items-center gap-3">
                <Checkbox
                  id={expirationToggleId}
                  checked={values.hasExpiration}
                  disabled={isSubmitting}
                  onCheckedChange={(checked) => updateField('hasExpiration', checked === true)}
                />
                <Label
                  htmlFor={expirationToggleId}
                  className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-ink"
                >
                  <CalendarClock className="size-4 text-muted-ink" aria-hidden="true" />
                  <span>Tetapkan tanggal kedaluwarsa (opsional)</span>
                </Label>
              </div>

              {values.hasExpiration && (
                <div className="flex max-w-xs flex-col gap-1.5 pl-8">
                  <Label htmlFor={expirationDateId} className="text-xs text-muted-ink">
                    Berlaku hingga akhir hari (23:59:59 waktu lokal)
                  </Label>
                  <Input
                    id={expirationDateId}
                    name="expirationDate"
                    type="date"
                    min={resolveTodayIsoDate()}
                    value={values.expirationDate}
                    onChange={(event) => updateField('expirationDate', event.target.value)}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.expirationDate)}
                    aria-describedby={
                      fieldErrors.expirationDate ? `${expirationDateId}-err` : undefined
                    }
                  />
                  {fieldErrors.expirationDate && (
                    <p id={`${expirationDateId}-err`} className="text-xs text-error">
                      {fieldErrors.expirationDate}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3 border-y border-border/80 py-4">
            <div className="flex items-start gap-2.5 text-sm text-body">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium text-ink">
                  Pemberitahuan Privasi &amp; Sifat Permanen On-Chain
                </p>
                <p className="text-xs leading-relaxed text-muted-ink sm:text-sm">
                  Nama penerima, judul program, dan nama penerbit akan tersimpan permanen serta
                  terbaca publik di blockchain. Jangan cantumkan NIK, NIM, tanggal lahir, alamat
                  rumah, nilai akademik, atau nomor telepon.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 pl-0.5">
              <Checkbox
                id={privacyCheckboxId}
                checked={values.privacyConfirmed}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
                aria-describedby={
                  fieldErrors.privacyConfirmed ? `${privacyCheckboxId}-err` : undefined
                }
                onCheckedChange={(checked) => updateField('privacyConfirmed', checked === true)}
              />
              <Label
                htmlFor={privacyCheckboxId}
                className="cursor-pointer text-sm leading-snug font-normal text-ink"
              >
                Saya memastikan penerima sertifikat telah diberi tahu dan menyetujui publikasi
                identitas serta metadata sertifikat ini secara permanen di blockchain.
              </Label>
            </div>
            {fieldErrors.privacyConfirmed && (
              <p id={`${privacyCheckboxId}-err`} className="pl-8 text-xs text-error">
                {fieldErrors.privacyConfirmed}
              </p>
            )}
          </div>

          {showStepper && (
            <TxStepper
              steps={ISSUE_TX_STEPS}
              activeStepIndex={isHashing ? 0 : activeStepIndex}
              status={stepperStatus}
              errorStepIndex={errorStepIndex}
              statusMessage={isHashing ? 'Menghitung digest SHA-256 di browser...' : statusMessage}
            />
          )}

          {txError && (
            <ErrorBanner
              title="Penerbitan Sertifikat Gagal"
              message={txError.message}
              code={txError.code}
              onRetry={() => void submit()}
              retryLabel="Coba Terbitkan Lagi"
              onDismiss={dismissTxError}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="submit"
              variant="default"
              disabled={isHashing || isSubmitting || precheckStatus === 'duplicate'}
              aria-busy={isSubmitting}
              className="w-full sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  <span>Memproses Transaksi...</span>
                </>
              ) : (
                <>
                  <FilePlus2 aria-hidden="true" />
                  <span>Terbitkan Sertifikat On-Chain</span>
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              disabled={isSubmitting || isHashing}
              onClick={resetAll}
              className="w-full sm:w-auto"
            >
              Reset Formulir
            </Button>
          </div>
        </div>
      </div>
    </form>
  )
}
