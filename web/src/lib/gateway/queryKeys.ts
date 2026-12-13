import type { Address, Bytes32 } from './ports'

export interface LogKeyFilters {
  readonly connectedAddress?: Address
  readonly issuer?: Address
  readonly certificateId?: bigint | string
  readonly fromBlock?: bigint | string
  readonly toBlock?: bigint | string
}

function normalizeAddress(address: Address): string {
  return address.toLowerCase()
}

function serializeOptionalBigInt(value: bigint | string | undefined): string | undefined {
  return value === undefined ? undefined : value.toString()
}

function serializeLogFilters(filters?: LogKeyFilters) {
  return {
    issuer: filters?.issuer ? normalizeAddress(filters.issuer) : undefined,
    certificateId: serializeOptionalBigInt(filters?.certificateId),
    fromBlock: serializeOptionalBigInt(filters?.fromBlock),
    toBlock: serializeOptionalBigInt(filters?.toBlock),
  }
}

/**
 * Centralized TanStack Query key factory enforcing `['certiproof', chainId, proxyAddress, connectedAddress?, entity, ...params]`
 * with `BigInt` values converted to strings for JSON-safe serialization and strict cache isolation.
 */
export const gatewayKeys = {
  all: ['certiproof'] as const,

  scope(chainId: number, proxyAddress: Address) {
    return ['certiproof', chainId, normalizeAddress(proxyAddress)] as const
  },

  verifyRoot(chainId: number, proxyAddress: Address) {
    return [...gatewayKeys.scope(chainId, proxyAddress), 'verify'] as const
  },

  verifyByHash(chainId: number, proxyAddress: Address, documentHash: Bytes32) {
    return [
      ...gatewayKeys.verifyRoot(chainId, proxyAddress),
      'hash',
      documentHash.toLowerCase(),
    ] as const
  },

  verifyById(chainId: number, proxyAddress: Address, certificateId: bigint | string) {
    return [
      ...gatewayKeys.verifyRoot(chainId, proxyAddress),
      'id',
      certificateId.toString(),
    ] as const
  },

  batchVerifyByIds(
    chainId: number,
    proxyAddress: Address,
    certificateIds: readonly (bigint | string)[],
  ) {
    return [
      ...gatewayKeys.verifyRoot(chainId, proxyAddress),
      'batch',
      certificateIds.map((id) => id.toString()),
    ] as const
  },

  totalCertificates(chainId: number, proxyAddress: Address) {
    return [...gatewayKeys.verifyRoot(chainId, proxyAddress), 'total'] as const
  },

  blockNumber(chainId: number, proxyAddress: Address) {
    return [...gatewayKeys.verifyRoot(chainId, proxyAddress), 'blockNumber'] as const
  },

  roleRoot(chainId: number, proxyAddress: Address, connectedAddress: Address) {
    return [
      ...gatewayKeys.scope(chainId, proxyAddress),
      normalizeAddress(connectedAddress),
      'role',
    ] as const
  },

  roleStatus(chainId: number, proxyAddress: Address, connectedAddress: Address) {
    return [...gatewayKeys.roleRoot(chainId, proxyAddress, connectedAddress), 'status'] as const
  },

  logsRoot(chainId: number, proxyAddress: Address, connectedAddress?: Address) {
    const base = gatewayKeys.scope(chainId, proxyAddress)
    return connectedAddress
      ? ([...base, normalizeAddress(connectedAddress), 'logs'] as const)
      : ([...base, 'logs'] as const)
  },

  issuedLogs(chainId: number, proxyAddress: Address, filters?: LogKeyFilters) {
    return [
      ...gatewayKeys.logsRoot(chainId, proxyAddress, filters?.connectedAddress),
      'issued',
      serializeLogFilters(filters),
    ] as const
  },

  revokedLogs(chainId: number, proxyAddress: Address, filters?: LogKeyFilters) {
    return [
      ...gatewayKeys.logsRoot(chainId, proxyAddress, filters?.connectedAddress),
      'revoked',
      serializeLogFilters(filters),
    ] as const
  },

  issuerRoleLogs(chainId: number, proxyAddress: Address, filters?: LogKeyFilters) {
    return [
      ...gatewayKeys.logsRoot(chainId, proxyAddress, filters?.connectedAddress),
      'issuers',
      serializeLogFilters(filters),
    ] as const
  },

  upgradedLogs(chainId: number, proxyAddress: Address, filters?: LogKeyFilters) {
    return [
      ...gatewayKeys.logsRoot(chainId, proxyAddress, filters?.connectedAddress),
      'upgraded',
      serializeLogFilters(filters),
    ] as const
  },
}
