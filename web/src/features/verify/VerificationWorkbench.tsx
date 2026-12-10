import { FileCheck2, Loader2, QrCode, RotateCcw, Search } from 'lucide-react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { FileDropzone } from '@/components/FileDropzone'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { CertificateResultCard } from './CertificateResultCard'
import {
  useVerifyCertificate,
  type VerifyGatewayDeps,
  type VerifyMode,
} from './useVerifyCertificate'

export interface VerificationWorkbenchProps extends VerifyGatewayDeps {
  readonly initialCertificateId?: string | bigint | null
  readonly initialTab?: VerifyMode
  readonly onTabChange?: (tab: VerifyMode) => void
  readonly onIdSubmit?: (certificateId: bigint) => void
  readonly onIdReset?: () => void
  readonly className?: string
}

function RpcLoadingNotice() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex items-center gap-3 rounded-md border border-border bg-canvas px-4 py-3 text-sm font-medium text-ink"
    >
      <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
      <span>Memeriksa catatan di blockchain...</span>
    </div>
  )
}

const MODE_DESCRIPTIONS: Record<VerifyMode, { readonly title: string; readonly detail: string }> = {
  file: {
    title: 'Verifikasi Integritas File (SHA-256 Lokal)',
    detail:
      'Browser menghitung hash SHA-256 dari seluruh byte dokumen Anda secara lokal dan mencocokkannya dengan catatan kontrak. File tidak pernah diunggah.',
  },
  id: {
    title: 'Verifikasi Catatan Certificate ID / QR',
    detail:
      'Membaca status catatan on-chain berdasarkan Certificate ID. Metode ini memeriksa status tercatat, bukan kecocokan isi file fisik yang Anda pegang.',
  },
}

/**
 * Above-the-fold public verification workbench with `File Sertifikat` and `Certificate ID / QR` tabs.
 */
export function VerificationWorkbench({
  initialCertificateId,
  initialTab,
  onTabChange,
  onIdSubmit,
  onIdReset,
  gateway,
  config: injectedConfig,
  className,
}: VerificationWorkbenchProps) {
  const { activeTab, setActiveTab, config, configError, file, id } = useVerifyCertificate({
    initialCertificateId,
    initialTab,
    onTabChange,
    onIdSubmit,
    onIdReset,
    gateway,
    config: injectedConfig,
  })

  const modeInfo = MODE_DESCRIPTIONS[activeTab]

  return (
    <section
      aria-label="Workbench Verifikasi Sertifikat"
      className={cn('flex flex-col gap-6', className)}
    >
      {configError && (
        <ErrorBanner
          title="Konfigurasi Jaringan Belum Lengkap"
          code={configError.code}
          message={configError.message}
        />
      )}

      <Card>
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as VerifyMode)}
          className="gap-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="w-full sm:w-fit">
              <TabsTrigger value="file" className="flex-1 sm:flex-initial">
                <FileCheck2 className="size-4" aria-hidden="true" />
                <span>File Sertifikat</span>
              </TabsTrigger>
              <TabsTrigger value="id" className="flex-1 sm:flex-initial">
                <QrCode className="size-4" aria-hidden="true" />
                <span>Certificate ID / QR</span>
              </TabsTrigger>
            </TabsList>
          </div>

          <div
            role="note"
            className="rounded-md border border-border bg-canvas px-4 py-3 text-sm leading-relaxed text-body"
          >
            <p className="font-semibold text-ink">{modeInfo.title}</p>
            <p className="mt-0.5 text-xs text-muted-ink sm:text-sm">{modeInfo.detail}</p>
          </div>

          <TabsContent value="file" className="flex flex-col gap-4">
            <FileDropzone
              id="verify-file-input"
              fileName={file.selectedFile?.fileName}
              fileSize={file.selectedFile?.fileSize}
              status={
                file.phase === 'hashing-local'
                  ? 'hashing'
                  : file.error?.source === 'hasher'
                    ? 'error'
                    : file.hashResult
                      ? 'ready'
                      : 'idle'
              }
              error={file.error?.source === 'hasher' ? file.error.message : null}
              disabled={file.phase === 'rpc-loading'}
              onFileSelect={(selected) => void file.verifyFile(selected)}
              onClear={file.reset}
            />

            {file.phase === 'rpc-loading' && <RpcLoadingNotice />}

            {file.error && file.error.source === 'gateway' && (
              <ErrorBanner
                title="Gagal Memeriksa Hash Dokumen"
                code={file.error.code}
                message={file.error.message}
                onRetry={file.retry}
              />
            )}
          </TabsContent>

          <TabsContent value="id" className="flex flex-col gap-4">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                id.submit()
              }}
              noValidate
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="verify-certificate-id">Certificate ID</Label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <Input
                    id="verify-certificate-id"
                    name="certificateId"
                    type="text"
                    inputMode="numeric"
                    value={id.inputValue}
                    onChange={(event) => id.setInputValue(event.target.value)}
                    placeholder="Contoh: 1 atau #1"
                    aria-invalid={Boolean(id.validationError)}
                    aria-describedby={
                      id.validationError ? 'verify-id-hint verify-id-error' : 'verify-id-hint'
                    }
                    className="font-mono"
                  />

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button
                      type="submit"
                      disabled={id.phase === 'rpc-loading'}
                      aria-busy={id.phase === 'rpc-loading'}
                      className="w-full sm:w-auto"
                    >
                      {id.phase === 'rpc-loading' ? (
                        <>
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          <span>Memeriksa...</span>
                        </>
                      ) : (
                        <>
                          <Search className="size-4" aria-hidden="true" />
                          <span>Periksa Sertifikat</span>
                        </>
                      )}
                    </Button>

                    {(id.inputValue || id.result) && (
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={id.phase === 'rpc-loading'}
                        onClick={id.reset}
                        className="w-full sm:w-auto"
                      >
                        <RotateCcw className="size-4" aria-hidden="true" />
                        <span>Reset</span>
                      </Button>
                    )}
                  </div>
                </div>

                <p id="verify-id-hint" className="text-xs text-muted-ink">
                  Masukkan angka Certificate ID (misal: 1) atau tempel tautan hasil pindai QR Code.
                </p>

                {id.validationError && (
                  <p id="verify-id-error" role="alert" className="text-sm font-medium text-error">
                    {id.validationError}
                  </p>
                )}
              </div>
            </form>

            {id.phase === 'rpc-loading' && <RpcLoadingNotice />}

            {id.error && id.error.source === 'gateway' && (
              <ErrorBanner
                title="Gagal Membaca Certificate ID"
                code={id.error.code}
                message={id.error.message}
                onRetry={id.retry}
              />
            )}
          </TabsContent>
        </Tabs>
      </Card>

      {activeTab === 'file' && file.phase === 'success' && file.result && (
        <CertificateResultCard
          mode="file"
          result={file.result}
          computedHash={file.hashResult?.hash ?? null}
          config={config}
          txProof={file.txProof}
        />
      )}

      {activeTab === 'id' && id.phase === 'success' && id.result && (
        <CertificateResultCard
          mode="id"
          result={id.result}
          searchedId={id.submittedId}
          config={config}
          txProof={id.txProof}
        />
      )}
    </section>
  )
}
