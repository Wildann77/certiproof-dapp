import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface TxStepDefinition {
  readonly id: string
  readonly label: string
}

export const ISSUE_TX_STEPS: readonly TxStepDefinition[] = [
  { id: 'hash', label: '1. Hashing Lokal (Browser)' },
  { id: 'precheck', label: '2. Pra-cek Duplikasi (RPC Read)' },
  { id: 'wallet', label: '3. Persetujuan Wallet' },
  { id: 'confirm', label: '4. Konfirmasi Blok' },
]

export const SIMPLE_TX_STEPS: readonly TxStepDefinition[] = [
  { id: 'wallet', label: '1. Persetujuan Wallet' },
  { id: 'confirm', label: '2. Konfirmasi Blok' },
]

export type TxStepperStatus = 'idle' | 'running' | 'success' | 'error'

export interface TxStepperProps {
  readonly steps?: readonly TxStepDefinition[]
  readonly activeStepIndex: number
  readonly status: TxStepperStatus
  readonly errorStepIndex?: number
  readonly statusMessage?: string
  readonly className?: string
}

type StepVisualState = 'done' | 'active' | 'error' | 'pending'

function resolveStepState(
  index: number,
  activeStepIndex: number,
  status: TxStepperStatus,
  errorStepIndex?: number,
): StepVisualState {
  if (status === 'success') {
    return 'done'
  }
  if (status === 'error') {
    const failedIndex = errorStepIndex ?? activeStepIndex
    if (index < failedIndex) return 'done'
    if (index === failedIndex) return 'error'
    return 'pending'
  }
  if (status === 'running') {
    if (index < activeStepIndex) return 'done'
    if (index === activeStepIndex) return 'active'
    return 'pending'
  }
  return 'pending'
}

/** Multi-phase transaction progress indicator separating local hashing, RPC check, wallet sign, and block finality. */
export function TxStepper({
  steps = ISSUE_TX_STEPS,
  activeStepIndex,
  status,
  errorStepIndex,
  statusMessage,
  className,
}: TxStepperProps) {
  return (
    <div
      aria-live="polite"
      className={cn('rounded-lg border border-border bg-surface p-4 text-ink', className)}
    >
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => {
          const stepState = resolveStepState(index, activeStepIndex, status, errorStepIndex)

          return (
            <li
              key={step.id}
              data-step-state={stepState}
              aria-current={stepState === 'active' ? 'step' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-md border px-3 py-2.5 text-sm transition-colors',
                stepState === 'done' && 'border-success/40 bg-success-soft text-success',
                stepState === 'active' && 'border-primary bg-canvas font-medium text-ink',
                stepState === 'error' && 'border-error/40 bg-error-soft font-medium text-error',
                stepState === 'pending' && 'border-border bg-canvas/60 text-muted-ink',
              )}
            >
              <span className="flex size-5 shrink-0 items-center justify-center">
                {stepState === 'done' && <CheckCircle2 className="size-4" aria-hidden="true" />}
                {stepState === 'active' && (
                  <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                )}
                {stepState === 'error' && <XCircle className="size-4" aria-hidden="true" />}
                {stepState === 'pending' && (
                  <span className="inline-flex size-4 items-center justify-center rounded-full border border-border text-[11px] font-mono">
                    {index + 1}
                  </span>
                )}
              </span>
              <span className="leading-snug">{step.label}</span>
            </li>
          )
        })}
      </ol>

      {statusMessage && (
        <p className="mt-3 text-sm text-body" data-testid="tx-stepper-message">
          {statusMessage}
        </p>
      )}
    </div>
  )
}
