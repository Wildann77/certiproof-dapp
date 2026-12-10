import { AlertCircle, AlertTriangle, ArrowRightLeft, RefreshCw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { GatewayErrorCode } from '@/lib/gateway'
import { cn } from '@/lib/utils'

export interface ErrorBannerProps {
  readonly title?: string
  readonly message: string
  readonly code?: GatewayErrorCode | string
  readonly tone?: 'error' | 'warning'
  readonly onRetry?: () => void
  readonly retryLabel?: string
  readonly onSwitchNetwork?: () => void
  readonly switchNetworkLabel?: string
  readonly onDismiss?: () => void
  readonly className?: string
}

/** Accessible recovery banner with clean uniform 1px border and non-destructive recovery actions. */
export function ErrorBanner({
  title,
  message,
  code,
  tone,
  onRetry,
  retryLabel = 'Coba Lagi',
  onSwitchNetwork,
  switchNetworkLabel = 'Pindah Jaringan',
  onDismiss,
  className,
}: ErrorBannerProps) {
  const resolvedTone =
    tone ?? (code === 'WRONG_CHAIN' || code === 'USER_REJECTED' ? 'warning' : 'error')
  const isWarning = resolvedTone === 'warning'
  const Icon = isWarning ? AlertTriangle : AlertCircle

  return (
    <div
      role="alert"
      data-tone={resolvedTone}
      data-error-code={code}
      className={cn(
        'flex flex-col gap-3 rounded-lg border p-4 text-ink',
        isWarning ? 'border-warning/35 bg-warning-soft/75' : 'border-error/35 bg-error-soft/75',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md',
              isWarning ? 'bg-warning/15 text-warning' : 'bg-error/15 text-error',
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-1">
            {title && <h4 className="text-sm font-medium text-ink">{title}</h4>}
            <p className="text-sm leading-relaxed text-body">{message}</p>
          </div>
        </div>

        {onDismiss && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onDismiss}
            aria-label="Tutup pesan error"
            className="shrink-0 text-muted-ink hover:text-ink"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>

      {(onRetry || onSwitchNetwork) && (
        <div className="flex flex-wrap items-center gap-3 pl-10">
          {onSwitchNetwork && (
            <Button type="button" variant="default" onClick={onSwitchNetwork}>
              <ArrowRightLeft aria-hidden="true" />
              {switchNetworkLabel}
            </Button>
          )}
          {onRetry && (
            <Button type="button" variant="secondary" onClick={onRetry}>
              <RefreshCw aria-hidden="true" />
              {retryLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
