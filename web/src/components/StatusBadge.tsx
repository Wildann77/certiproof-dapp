import type { VariantProps } from 'class-variance-authority'
import { ClockAlert, FileQuestion, type LucideIcon, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Badge, type badgeVariants } from '@/components/ui/badge'
import type { CertificateStatus } from '@/lib/gateway'

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>

interface StatusPresentation {
  readonly variant: BadgeVariant
  readonly icon: LucideIcon
  readonly label: CertificateStatus
}

const STATUS_PRESENTATION: Record<CertificateStatus, StatusPresentation> = {
  VALID: {
    variant: 'valid',
    icon: ShieldCheck,
    label: 'VALID',
  },
  REVOKED: {
    variant: 'revoked',
    icon: ShieldAlert,
    label: 'REVOKED',
  },
  EXPIRED: {
    variant: 'expired',
    icon: ClockAlert,
    label: 'EXPIRED',
  },
  NOT_FOUND: {
    variant: 'notFound',
    icon: FileQuestion,
    label: 'NOT_FOUND',
  },
}

export interface StatusBadgeProps {
  readonly status: CertificateStatus
  readonly className?: string
}

/** Semantic certificate status pill pairing a Lucide icon with an explicit status label. */
export function StatusBadge({ status, className }: StatusBadgeProps) {
  const { variant, icon: Icon, label } = STATUS_PRESENTATION[status]

  return (
    <Badge variant={variant} className={className} data-status={status}>
      <Icon aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  )
}
