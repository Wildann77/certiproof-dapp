import {
  type HistoryGatewayConfig,
  useCertificateHistory,
} from '@/components/useCertificateHistory'
import type { Address, PublicGatewayPort } from '@/lib/gateway'

export {
  type CertificateHistoryItem,
  type CertificateHistoryStatusFilter,
  type CertificateHistorySummary,
  filterCertificateHistory,
  LOGS_STALE_TIME_MS,
  mergeCertificateHistoryData,
  summarizeCertificateHistory,
} from '@/components/useCertificateHistory'

export interface UseIssuerHistoryOptions {
  readonly issuerAddress?: Address | null
  readonly publicGateway?: PublicGatewayPort
  readonly config?: HistoryGatewayConfig
  readonly enabled?: boolean
}

/**
 * Reads certificates issued by `issuerAddress` via chunked `getLogs` (`staleTime` 2 min, no polling)
 * enriched with current on-chain status (`VALID | EXPIRED | REVOKED`) and revocation logs.
 */
export function useIssuerHistory({
  issuerAddress,
  publicGateway,
  config,
  enabled = true,
}: UseIssuerHistoryOptions) {
  return useCertificateHistory({
    scope: 'issuer',
    issuerAddress,
    publicGateway,
    config,
    enabled,
  })
}
