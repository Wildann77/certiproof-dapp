import {
  type HistoryGatewayConfig,
  useCertificateHistory,
} from '@/components/useCertificateHistory'
import type { PublicGatewayPort } from '@/lib/gateway'

export interface UseAdminAuditOptions {
  readonly publicGateway?: PublicGatewayPort
  readonly config?: HistoryGatewayConfig
  readonly enabled?: boolean
}

/**
 * Reads all `CertificateIssued` and `CertificateRevoked` logs across all Issuers on demand
 * and evaluates live status (`VALID | EXPIRED | REVOKED`) in batch.
 */
export function useAdminAudit({ publicGateway, config, enabled = true }: UseAdminAuditOptions) {
  return useCertificateHistory({
    scope: 'admin',
    publicGateway,
    config,
    enabled,
  })
}
