import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import {
  type PortalGatewayConfig,
  useResolvedGatewayClients,
} from '@/components/useResolvedGatewayClients'
import {
  type Address,
  type Bytes32,
  type CertificateIssuedEvent,
  type CertificateRevokedEvent,
  type CertificateStatus,
  gatewayKeys,
  type Hex,
  normalizeGatewayError,
  type PublicGatewayPort,
  type SupportedChainId,
  shouldRetryGatewayQuery,
  type VerificationResult,
} from '@/lib/gateway'

export const LOGS_STALE_TIME_MS = 120_000

const FALLBACK_CHAIN_ID: SupportedChainId = 11155111
const FALLBACK_PROXY_ADDRESS: Address = '0x0000000000000000000000000000000000000000'

export type CertificateHistoryScope = 'issuer' | 'admin'
export type CertificateHistoryStatusFilter = 'ALL' | 'VALID' | 'EXPIRED' | 'REVOKED'

export interface CertificateHistoryItem {
  readonly certificateId: bigint
  readonly documentHash: Bytes32
  readonly issuer: Address
  readonly issuerName: string
  readonly recipientName: string
  readonly courseTitle: string
  readonly issuedAt: number
  readonly expiresAt: number
  readonly status: CertificateStatus
  readonly revoked: boolean
  readonly revokedAt: number
  readonly revocationReason: string
  readonly issuedTxHash: Hex
  readonly issuedBlockNumber: bigint
  readonly revokedTxHash: Hex | null
  readonly revokedBlockNumber: bigint | null
  readonly revokedBy: Address | null
}

export interface CertificateHistorySummary {
  readonly total: number
  readonly valid: number
  readonly expired: number
  readonly revoked: number
}

export type HistoryGatewayConfig = PortalGatewayConfig

export interface UseCertificateHistoryOptions {
  readonly scope: CertificateHistoryScope
  readonly issuerAddress?: Address | null
  readonly publicGateway?: PublicGatewayPort
  readonly config?: HistoryGatewayConfig
  readonly enabled?: boolean
}

/**
 * Combines `CertificateIssued` logs, `CertificateRevoked` logs, and live `verifyById` batch results
 * into normalized history records ordered newest-first.
 */
export function mergeCertificateHistoryData(
  issuedLogs: readonly CertificateIssuedEvent[],
  revokedLogs: readonly CertificateRevokedEvent[],
  verifications: readonly VerificationResult[],
): CertificateHistoryItem[] {
  const revokedById = new Map<string, CertificateRevokedEvent>()
  for (const log of revokedLogs) {
    const key = log.certificateId.toString()
    if (!revokedById.has(key)) {
      revokedById.set(key, log)
    }
  }

  return issuedLogs.map((issued, index) => {
    const verification = verifications[index]
    const liveCert = verification?.certificate
    const revokedLog = revokedById.get(issued.certificateId.toString())
    const status: CertificateStatus =
      verification?.status && verification.status !== 'NOT_FOUND'
        ? verification.status
        : revokedLog
          ? 'REVOKED'
          : issued.expiresAt > 0 && Math.floor(Date.now() / 1000) >= issued.expiresAt
            ? 'EXPIRED'
            : 'VALID'

    return {
      certificateId: issued.certificateId,
      documentHash: liveCert?.documentHash ?? issued.documentHash,
      issuer: liveCert?.issuer ?? issued.issuer,
      issuerName: liveCert?.issuerName ?? issued.issuerName,
      recipientName: liveCert?.recipientName ?? issued.recipientName,
      courseTitle: liveCert?.courseTitle ?? issued.courseTitle,
      issuedAt: liveCert?.issuedAt ?? issued.issuedAt,
      expiresAt: liveCert?.expiresAt ?? issued.expiresAt,
      status,
      revoked: liveCert?.revoked ?? Boolean(revokedLog),
      revokedAt: liveCert?.revokedAt ?? revokedLog?.revokedAt ?? 0,
      revocationReason: liveCert?.revocationReason ?? revokedLog?.reason ?? '',
      issuedTxHash: issued.txHash,
      issuedBlockNumber: issued.blockNumber,
      revokedTxHash: revokedLog?.txHash ?? null,
      revokedBlockNumber: revokedLog?.blockNumber ?? null,
      revokedBy: revokedLog?.revokedBy ?? null,
    }
  })
}

/** Filters history records by live verification status and a free-text search query. */
export function filterCertificateHistory(
  items: readonly CertificateHistoryItem[],
  statusFilter: CertificateHistoryStatusFilter,
  searchQuery: string,
): CertificateHistoryItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase()

  return items.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) {
      return false
    }

    if (!normalizedQuery) {
      return true
    }

    const idText = item.certificateId.toString()
    return (
      idText === normalizedQuery ||
      `#${idText}`.includes(normalizedQuery) ||
      item.recipientName.toLowerCase().includes(normalizedQuery) ||
      item.courseTitle.toLowerCase().includes(normalizedQuery) ||
      item.issuerName.toLowerCase().includes(normalizedQuery) ||
      item.issuer.toLowerCase().includes(normalizedQuery) ||
      item.documentHash.toLowerCase().includes(normalizedQuery)
    )
  })
}

/** Counts total, valid, expired, and revoked certificates across a history list. */
export function summarizeCertificateHistory(
  items: readonly CertificateHistoryItem[],
): CertificateHistorySummary {
  let valid = 0
  let expired = 0
  let revoked = 0

  for (const item of items) {
    if (item.status === 'VALID') valid += 1
    else if (item.status === 'EXPIRED') expired += 1
    else if (item.status === 'REVOKED') revoked += 1
  }

  return {
    total: items.length,
    valid,
    expired,
    revoked,
  }
}

/**
 * Reads chunked certificate issuance/revocation logs on demand (zero polling) and resolves live
 * on-chain status in batch via `batchVerifyByIds`.
 */
export function useCertificateHistory({
  scope,
  issuerAddress,
  publicGateway: injectedGateway,
  config: injectedConfig,
  enabled = true,
}: UseCertificateHistoryOptions) {
  const {
    config,
    configError,
    publicGateway: resolvedGateway,
  } = useResolvedGatewayClients({
    config: injectedConfig,
    publicGateway: injectedGateway,
  })

  const chainId = config?.chainId ?? FALLBACK_CHAIN_ID
  const contractAddress = config?.contractAddress ?? FALLBACK_PROXY_ADDRESS
  const canQuery =
    enabled && Boolean(resolvedGateway && config) && (scope === 'admin' || Boolean(issuerAddress))

  const query = useQuery({
    queryKey: [
      ...gatewayKeys.issuedLogs(
        chainId,
        contractAddress,
        scope === 'issuer' && issuerAddress
          ? { connectedAddress: issuerAddress, issuer: issuerAddress }
          : undefined,
      ),
      'with-status',
    ],
    queryFn: async ({ signal }): Promise<CertificateHistoryItem[]> => {
      if (!resolvedGateway) {
        return []
      }

      const [issuedLogs, revokedLogs] = await Promise.all([
        resolvedGateway.getCertificateIssuedLogs({
          issuer: scope === 'issuer' && issuerAddress ? issuerAddress : undefined,
          signal,
        }),
        resolvedGateway.getCertificateRevokedLogs({ signal }),
      ])

      if (issuedLogs.length === 0) {
        return []
      }

      const certificateIds = issuedLogs.map((item) => item.certificateId)
      const verifications = await resolvedGateway.batchVerifyByIds(certificateIds, { signal })
      return mergeCertificateHistoryData(issuedLogs, revokedLogs, verifications)
    },
    enabled: canQuery,
    staleTime: LOGS_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  })

  const normalizedError = useMemo(() => {
    if (configError) return configError
    return query.error ? normalizeGatewayError(query.error) : null
  }, [configError, query.error])

  return {
    config,
    configError,
    items: query.data ?? [],
    isLoading: canQuery && query.isPending,
    isFetching: query.isFetching,
    error: normalizedError,
    refetch: () => void query.refetch(),
  }
}
