import { CheckCircle2, Cpu, FileText, Loader2, Lock, Trash2, Upload } from 'lucide-react'
import { type DragEvent, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

export type DropzoneStatus = 'idle' | 'hashing' | 'ready' | 'error'

export interface FileDropzoneProps {
  readonly onFileSelect: (file: File) => void
  readonly onClear?: () => void
  readonly fileName?: string | null
  readonly fileSize?: number | null
  readonly status?: DropzoneStatus
  readonly error?: string | null
  readonly disabled?: boolean
  readonly accept?: string
  readonly id?: string
  readonly label?: string
  readonly className?: string
}

const DEFAULT_ACCEPT = '.pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg'

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** Accessible client-side file dropzone with neon coral glass styling, drag-and-drop, and hashing progress. */
export function FileDropzone({
  onFileSelect,
  onClear,
  fileName,
  fileSize,
  status = 'idle',
  error,
  disabled = false,
  accept = DEFAULT_ACCEPT,
  id,
  label = 'File Sertifikat (PDF, PNG, atau JPG)',
  className,
}: FileDropzoneProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const errorId = `${inputId}-error`
  const hintId = `${inputId}-hint`
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const isBusy = status === 'hashing'
  const isInteractiveDisabled = disabled || isBusy
  const hasFile = Boolean(fileName)

  const openFilePicker = () => {
    if (isInteractiveDisabled) return
    inputRef.current?.click()
  }

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      onFileSelect(file)
    }
    event.target.value = ''
  }

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    if (!isInteractiveDisabled) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (isInteractiveDisabled) return
    const file = event.dataTransfer.files?.[0]
    if (file) {
      onFileSelect(file)
    }
  }

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <Label htmlFor={inputId} className="text-sm font-medium text-ink">
        {label}
      </Label>

      <section
        aria-label={label}
        data-testid="file-dropzone-area"
        data-dragging={isDragging ? 'true' : 'false'}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'rounded-2xl border-[1.5px] border-dashed border-primary/65 bg-surface-soft/80 backdrop-blur-sm transition-[border-color,box-shadow,transform] duration-200 ease-out',
          !hasFile &&
            'hover:border-primary hover:bg-surface/85 hover:shadow-[0_0_32px_rgba(217,106,67,0.16)]',
          isDragging &&
            'scale-[1.005] border-primary bg-surface ring-4 ring-primary/20 shadow-[0_0_36px_rgba(217,106,67,0.24)]',
          status === 'error' && 'border-error bg-error-soft/50',
          isInteractiveDisabled && 'opacity-75',
        )}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          disabled={isInteractiveDisabled}
          aria-describedby={error ? `${hintId} ${errorId}` : hintId}
          aria-invalid={status === 'error' || Boolean(error)}
          onChange={handleInputChange}
          className="sr-only"
        />

        {hasFile ? (
          <div className="p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink">
                  {isBusy ? (
                    <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
                  ) : (
                    <FileText className="size-5 text-primary" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{fileName}</p>
                  <p className="mt-0.5 text-xs text-muted-ink">
                    {isBusy
                      ? 'Menghitung SHA-256 di browser...'
                      : typeof fileSize === 'number'
                        ? formatBytes(fileSize)
                        : 'Siap diproses'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isInteractiveDisabled}
                  aria-busy={isBusy}
                  onClick={openFilePicker}
                >
                  <Upload aria-hidden="true" />
                  Ganti File
                </Button>
                {onClear && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isInteractiveDisabled}
                    onClick={onClear}
                    aria-label="Hapus file terpilih"
                  >
                    <Trash2 aria-hidden="true" />
                    Hapus
                  </Button>
                )}
              </div>
            </div>

            {isBusy && (
              <div
                aria-hidden="true"
                className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface-strong"
              >
                <div className="h-full w-2/3 animate-pulse rounded-full bg-gradient-to-r from-primary via-primary-hover to-emerald" />
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-border pt-3.5 text-xs font-medium text-muted-ink">
              <Lock className="size-3.5 shrink-0 text-emerald" aria-hidden="true" />
              <Cpu className="size-3.5 shrink-0 text-accent" aria-hidden="true" />
              <span>Diproses 100% di browser · Maks 10 MB · PDF/PNG/JPG</span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={isInteractiveDisabled}
            aria-busy={isBusy}
            onClick={openFilePicker}
            className="group flex w-full cursor-pointer flex-col items-center gap-3.5 rounded-2xl px-6 py-9 text-center focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/30 disabled:cursor-not-allowed"
          >
            <div className="relative flex size-16 items-center justify-center rounded-2xl border border-border/80 bg-surface-dark/90 p-2 shadow-[0_0_24px_rgba(217,106,67,0.18)] transition-transform duration-200 group-hover:scale-105 group-hover:border-primary/60">
              {isBusy ? (
                <Loader2 className="size-7 animate-spin text-primary" aria-hidden="true" />
              ) : (
                <img
                  src="/images/workbench-upload-icon.png"
                  alt=""
                  width={48}
                  height={48}
                  aria-hidden="true"
                  decoding="async"
                  className="size-12 object-contain"
                />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-base font-medium text-ink">
                {isBusy
                  ? 'Menghitung SHA-256 di browser...'
                  : 'Pilih atau Seret File Sertifikat ke Sini'}
              </span>
              <span id={hintId} className="text-sm text-muted-ink">
                Format PDF, PNG, JPG (Maks 10MB) — Diproses lokal di browser Anda
              </span>
            </div>

            <span className="mt-1 inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-canvas/85 px-4 py-2 text-sm font-medium text-ink transition-colors group-hover:border-primary/60 group-hover:bg-surface">
              <Upload className="size-4 text-primary" aria-hidden="true" />
              <span>Pilih File</span>
            </span>

            <div className="mt-1 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-border bg-canvas/80 px-3.5 py-1.5 text-xs font-medium text-muted-ink">
              <CheckCircle2 className="size-3.5 shrink-0 text-emerald" aria-hidden="true" />
              <span>Enkripsi lokal SHA-256 langsung di browser — Tanpa unggah ke server</span>
              <span className="sr-only">Diproses 100% di browser · Maks 10 MB · PDF/PNG/JPG</span>
            </div>
          </button>
        )}
      </section>

      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  )
}
