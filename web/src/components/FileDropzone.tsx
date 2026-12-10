import { Cpu, FileText, Loader2, Lock, Trash2, Upload } from 'lucide-react'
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

/** Accessible client-side file dropzone enforcing native keyboard and drag-and-drop selection. */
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

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!isInteractiveDisabled) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (isInteractiveDisabled) return
    const file = event.dataTransfer.files?.[0]
    if (file) {
      onFileSelect(file)
    }
  }

  return (
    <div className={cn('flex flex-col gap-2.5', className)}>
      <Label htmlFor={inputId}>{label}</Label>

      <section
        aria-label={label}
        data-testid="file-dropzone-area"
        data-dragging={isDragging ? 'true' : 'false'}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'rounded-lg border-[1.5px] border-dashed border-accent bg-canvas px-6 py-8 transition-colors',
          isDragging && 'border-primary bg-surface-soft',
          status === 'error' && 'border-error bg-error-soft/40',
          isInteractiveDisabled && 'opacity-70',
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink">
                {isBusy ? (
                  <Loader2 className="size-5 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <FileText className="size-5 text-primary" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{fileName}</p>
                <p className="text-xs text-muted-ink">
                  {isBusy
                    ? 'Menghitung SHA-256 di browser...'
                    : typeof fileSize === 'number'
                      ? formatBytes(fileSize)
                      : 'Siap diproses'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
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
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <button
              type="button"
              disabled={isInteractiveDisabled}
              aria-busy={isBusy}
              onClick={openFilePicker}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-strong focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy ? (
                <>
                  <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                  <span>Menghitung SHA-256 di browser...</span>
                </>
              ) : (
                <>
                  <Upload className="size-4 text-primary" aria-hidden="true" />
                  <span>Pilih atau Seret File Sertifikat</span>
                </>
              )}
            </button>

            <p id={hintId} className="text-xs text-muted-ink">
              Klik tombol di atas atau seret dokumen ke area ini (tanpa unggah ke server).
            </p>
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-2 border-t border-border-soft pt-3 text-xs font-medium text-muted-ink">
          <Lock className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <Cpu className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>Diproses 100% di browser · Maks 10 MB · PDF/PNG/JPG</span>
        </div>
      </section>

      {error && (
        <p id={errorId} role="alert" className="text-sm font-medium text-error">
          {error}
        </p>
      )}
    </div>
  )
}
