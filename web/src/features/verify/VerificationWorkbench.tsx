import {
  Download,
  FileCheck2,
  Loader2,
  Play,
  QrCode,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { ErrorBanner } from '@/components/ErrorBanner'
import { FileDropzone } from '@/components/FileDropzone'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { Address, VerificationResult } from '@/lib/gateway/public'
import { type HexBytes32, hashCertificateFile } from '@/lib/hasher'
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
  readonly isDemo?: boolean
}

const DEMO_ISSUER_ADDRESS = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const SAMPLE_IMAGE_URL = '/images/sample-certificate.jpg'

async function loadSampleCertificateFile(): Promise<File> {
  try {
    const response = await fetch(SAMPLE_IMAGE_URL)
    if (response.ok) {
      const blob = await response.blob()
      return new File([blob], 'sample-certificate.jpg', { type: 'image/jpeg' })
    }
  } catch {
    // Offline or test-environment fallback: construct deterministic JPEG bytes with valid magic header.
  }
  const header = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
  const body = new TextEncoder().encode('CertiProof Sample Certificate Preview (Demo)')
  const trailer = new Uint8Array([0xff, 0xd9])
  const bytes = new Uint8Array(header.length + body.length + trailer.length)
  bytes.set(header, 0)
  bytes.set(body, header.length)
  bytes.set(trailer, header.length + body.length)

  const file = new File([bytes], 'sample-certificate.jpg', { type: 'image/jpeg' })
  if (typeof file.arrayBuffer !== 'function') {
    Object.defineProperty(file, 'arrayBuffer', {
      configurable: true,
      value: () =>
        Promise.resolve(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
    })
  }
  return file
}

function RpcLoadingState() {
  return (
    <div className="flex flex-col gap-5 animate-in fade-in-0 duration-150">
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="flex items-center gap-3 rounded-xl border border-border bg-surface-soft/85 px-4 py-3 text-sm font-medium text-ink"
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
        <FileCheck2 className="mt-0.5 size-4 shrink-0 text-emerald" aria-hidden="true" />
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
      <QrCode className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
      <div>
        <p className="font-medium text-ink">Verifikasi Catatan Certificate ID &amp; Scan QR</p>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-ink sm:text-sm">
          Membaca status catatan on-chain berdasarkan Certificate ID atau URL QR. Metode ini
          memeriksa status tercatat, bukan kecocokan isi file fisik yang Anda pegang.
        </p>
      </div>
    </div>
  )
}

/**
 * Glassmorphic public verification workbench supporting real local SHA-256 hashing,
 * on-chain verification, and an explicitly labeled sample certificate simulation fallback.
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

  const [sampleLoading, setSampleLoading] = useState(false)
  const [sampleDemoResult, setSampleDemoResult] = useState<{
    readonly hash: HexBytes32
    readonly result: VerificationResult
  } | null>(null)

  const handleRunSampleSimulation = async () => {
    setSampleLoading(true)
    setSampleDemoResult(null)
    try {
      const sampleFile = await loadSampleCertificateFile()
      const hashed = await hashCertificateFile(sampleFile)

      if (gateway || config) {
        await file.verifyFile(sampleFile)
      }

      setSampleDemoResult({
        hash: hashed.hash,
        result: {
          status: 'VALID',
          certificate: {
            certificateId: 1n,
            documentHash: hashed.hash,
            issuer: DEMO_ISSUER_ADDRESS,
            issuedAt: 1_760_000_000,
            revoked: false,
            expiresAt: 0,
            revokedAt: 0,
            issuerName: 'CertiProof Reference Academy (Demo)',
            recipientName: 'Nadia Kusuma (Simulasi)',
            courseTitle: 'CertiProof — Certificate of Verification (Sampel)',
            revocationReason: '',
          },
        },
      })
    } finally {
      setSampleLoading(false)
    }
  }

  const handleUserFileSelect = (selected: File) => {
    setSampleDemoResult(null)
    void file.verifyFile(selected)
  }

  const handleFileReset = () => {
    setSampleDemoResult(null)
    file.reset()
  }

  const shouldUseSampleDemo =
    sampleDemoResult !== null &&
    file.phase !== 'hashing-local' &&
    file.phase !== 'rpc-loading' &&
    (file.result === null || file.result.status === 'NOT_FOUND' || file.error !== null)

  const activeResultSnapshot: ActiveResultSnapshot | null =
    activeTab === 'file' && file.phase === 'success' && file.result && !shouldUseSampleDemo
      ? {
          key: `file-${file.hashResult?.hash ?? ''}`,
          mode: 'file',
          result: file.result,
          computedHash: file.hashResult?.hash ?? null,
          searchedId: null,
          txProof: file.txProof,
        }
      : activeTab === 'file' && shouldUseSampleDemo && sampleDemoResult
        ? {
            key: `demo-${sampleDemoResult.hash}`,
            mode: 'file',
            result: sampleDemoResult.result,
            computedHash: sampleDemoResult.hash,
            searchedId: null,
            txProof: file.txProof,
            isDemo: true,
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
    sampleLoading ||
    (activeTab === 'file' && file.phase === 'rpc-loading') ||
    (activeTab === 'id' && id.phase === 'rpc-loading')

  return (
    <section
      aria-label="Workbench Verifikasi Sertifikat"
      className={cn('flex flex-col gap-6', className)}
    >
      {configError && !shouldUseSampleDemo && (
        <ErrorBanner
          title="Konfigurasi Jaringan Belum Lengkap"
          code={configError.code}
          message={configError.message}
        />
      )}

      <div className="relative overflow-hidden rounded-2xl border border-border bg-surface/75 p-5 shadow-[0_16px_48px_rgba(0,0,0,0.18)] backdrop-blur-md dark:border-primary/20 dark:bg-[#161514]/85 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/60 to-emerald/50"
        />

        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as VerifyMode)}
          className="gap-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="w-full sm:w-fit">
              <TabsTrigger value="file" className="flex-1 sm:flex-initial">
                <span
                  className="size-2 rounded-full bg-emerald shadow-[0_0_8px_var(--emerald-glow)]"
                  aria-hidden="true"
                />
                <span>File Sertifikat (PDF, PNG, JPG)</span>
              </TabsTrigger>
              <TabsTrigger value="id" className="flex-1 sm:flex-initial">
                <Search className="size-4" aria-hidden="true" />
                <span>Certificate ID &amp; Scan QR</span>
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
                file.phase === 'hashing-local' || sampleLoading
                  ? 'hashing'
                  : file.error?.source === 'hasher'
                    ? 'error'
                    : file.hashResult
                      ? 'ready'
                      : 'idle'
              }
              error={file.error?.source === 'hasher' ? file.error.message : null}
              disabled={file.phase === 'rpc-loading' || sampleLoading}
              onFileSelect={handleUserFileSelect}
              onClear={handleFileReset}
            />

            {/* Sample Certificate Shortcut */}
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-border/90 bg-surface-soft/80 p-4 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-dark">
                  <img
                    src={SAMPLE_IMAGE_URL}
                    alt="Pratinjau dokumen sertifikat sampel CertiProof"
                    width={160}
                    height={112}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <p className="truncate text-sm font-medium text-ink">
                      Belum punya file? Uji dengan Sertifikat Sampel
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-ink">
                    Menghitung hash SHA-256 asli di browser, cek on-chain, atau tampilkan simulasi
                    demo terlabel.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={sampleLoading || file.phase === 'rpc-loading'}
                  onClick={() => void handleRunSampleSimulation()}
                >
                  {sampleLoading ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="size-3.5 text-primary" aria-hidden="true" />
                  )}
                  <span>Uji Sampel</span>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href={SAMPLE_IMAGE_URL} download="certiproof-sample-certificate.jpg">
                    <Download className="size-3.5" aria-hidden="true" />
                    <span>Unduh</span>
                  </a>
                </Button>
              </div>
            </div>

            {file.error && file.error.source === 'gateway' && !shouldUseSampleDemo && (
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

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p id="verify-id-hint" className="text-xs text-muted-ink">
                    Masukkan angka Certificate ID (misal: 1) atau tempel tautan hasil pindai QR
                    Code.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      id.setInputValue('1')
                      id.submit('1')
                    }}
                    className="cursor-pointer rounded-full border border-border bg-surface-soft px-2.5 py-1 font-mono text-xs text-muted-ink transition-[border-color] hover:border-primary/50 hover:text-ink"
                  >
                    Coba ID #1
                  </button>
                </div>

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
          isDemo={activeResultSnapshot.isDemo}
        />
      )}
    </section>
  )
}
