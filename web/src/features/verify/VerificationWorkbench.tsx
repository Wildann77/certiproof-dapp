import { FileCheck2, Info, Loader2, QrCode, RotateCcw, Search } from 'lucide-react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { FileDropzone } from '@/components/FileDropzone'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { VerificationResult } from '@/lib/gateway/public'
import type { HexBytes32 } from '@/lib/hasher'
import { cn } from '@/lib/utils'
import { CertificateResultCard } from './CertificateResultCard'
import {
  type TxProofControls,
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

interface ActiveResultSnapshot {
  readonly key: string
  readonly mode: VerifyMode
  readonly result: VerificationResult
  readonly computedHash: HexBytes32 | null
  readonly searchedId: bigint | null
  readonly txProof: TxProofControls
}

function RpcLoadingState() {
  return (
    <div className="flex flex-col gap-5 animate-in fade-in-0 duration-150">
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="flex items-center gap-3 rounded-lg border border-border bg-surface-soft px-4 py-3 text-sm font-medium text-ink"
      >
        <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
        <span>Memeriksa catatan di blockchain...</span>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12" aria-hidden="true">
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface/65 p-6 sm:p-8 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-7 w-28 rounded-full" />
            <Skeleton className="h-7 w-40 rounded-full" />
          </div>
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-14 w-full" />
          <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface-dark p-6 lg:col-span-5">
          <Skeleton className="h-6 w-48 bg-surface-dark-elevated" />
          <Skeleton className="h-20 w-full bg-surface-dark-soft" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-16 w-full bg-surface-dark-soft" />
            <Skeleton className="h-16 w-full bg-surface-dark-soft" />
          </div>
        </div>
      </div>
    </div>
  )
}

function ModeSemanticNotice({ mode }: { readonly mode: VerifyMode }) {
  if (mode === 'file') {
    return (
      <div className="flex items-start gap-2.5 border-b border-border/80 pb-4 text-sm text-body">
        <FileCheck2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
        <div>
          <p className="font-medium text-ink">Verifikasi Integritas File (SHA-256 Lokal)</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-ink sm:text-sm">
            Browser menghitung hash SHA-256 dari seluruh byte dokumen Anda secara lokal dan
            mencocokkannya dengan catatan kontrak. File tidak pernah diunggah.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-2.5 border-b border-border/80 pb-4 text-sm text-body">
      <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
      <div>
        <p className="font-medium text-ink">Verifikasi Catatan Certificate ID / QR</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-ink sm:text-sm">
          Membaca status catatan on-chain berdasarkan Certificate ID. Metode ini memeriksa status
          tercatat, bukan kecocokan isi file fisik yang Anda pegang.
        </p>
      </div>
    </div>
  )
}

/**
 * Clean single-surface public verification workbench with synchronized tabs and zero double-animation.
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

  const activeResultSnapshot: ActiveResultSnapshot | null =
    activeTab === 'file' && file.phase === 'success' && file.result
      ? {
          key: `file-${file.hashResult?.hash ?? ''}`,
          mode: 'file',
          result: file.result,
          computedHash: file.hashResult?.hash ?? null,
          searchedId: null,
          txProof: file.txProof,
        }
      : activeTab === 'id' && id.phase === 'success' && id.result
        ? {
            key: `id-${id.submittedId?.toString() ?? ''}`,
            mode: 'id',
            result: id.result,
            computedHash: null,
            searchedId: id.submittedId,
            txProof: id.txProof,
          }
        : null

  const isRpcLoading =
    (activeTab === 'file' && file.phase === 'rpc-loading') ||
    (activeTab === 'id' && id.phase === 'rpc-loading')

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

      <div className="rounded-xl border border-border bg-surface/75 p-5 sm:p-8">
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as VerifyMode)}
          className="gap-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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

            <span className="text-xs font-medium text-muted-ink">
              Tanpa akun · Tanpa Wallet · Read-only
            </span>
          </div>

          <TabsContent value="file" className="flex flex-col gap-5">
            <ModeSemanticNotice mode="file" />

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

            {file.error && file.error.source === 'gateway' && (
              <ErrorBanner
                title="Gagal Memeriksa Hash Dokumen"
                code={file.error.code}
                message={file.error.message}
                onRetry={file.retry}
              />
            )}
          </TabsContent>

          <TabsContent value="id" className="flex flex-col gap-5">
            <ModeSemanticNotice mode="id" />

            <form
              onSubmit={(event) => {
                event.preventDefault()
                id.submit()
              }}
              noValidate
              className="flex flex-col gap-3"
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor="verify-certificate-id" className="text-sm font-medium text-ink">
                  Certificate ID
                </Label>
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

                  <div className="flex flex-col gap-2.5 sm:flex-row">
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
      </div>

      {isRpcLoading && <RpcLoadingState />}

      {!isRpcLoading && activeResultSnapshot && (
        <CertificateResultCard
          key={activeResultSnapshot.key}
          mode={activeResultSnapshot.mode}
          result={activeResultSnapshot.result}
          computedHash={activeResultSnapshot.computedHash}
          searchedId={activeResultSnapshot.searchedId}
          config={config}
          txProof={activeResultSnapshot.txProof}
        />
      )}
    </section>
  )
}
