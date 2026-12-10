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

/** Accessible recovery banner displaying specific failure causes and non-destructive actions. */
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
        'flex flex-col gap-3 rounded-lg border border-l-4 p-4 text-ink',
        isWarning
          ? 'border-warning/35 border-l-warning bg-warning-soft'
          : 'border-error/35 border-l-error bg-error-soft',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Icon
            className={cn('mt-0.5 size-5 shrink-0', isWarning ? 'text-warning' : 'text-error')}
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            {title && <h4 className="text-sm font-semibold text-ink">{title}</h4>}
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
        <div className="flex flex-wrap items-center gap-3 pl-8">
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
