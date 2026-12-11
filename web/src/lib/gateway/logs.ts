import type { PublicClient } from 'viem'
import { certificateRegistryAbi } from './abi'
import { assertNotAborted, GatewayError, getErrorMessage, normalizeGatewayError } from './errors'
import type {
  Address,
  Bytes32,
  CertificateIssuedEvent,
  CertificateRevokedEvent,
  ContractUpgradedEvent,
  Hex,
  IssuerGrantedEvent,
  IssuerRevokedEvent,
  IssuerRoleEvent,
  LogRangeParams,
} from './ports'

export const DEFAULT_LOG_CHUNK_SIZE = 5_000
export const MIN_ADAPTIVE_CHUNK_SIZE = 100n

export interface BlockRange {
  readonly fromBlock: bigint
  readonly toBlock: bigint
}

type RegistryEventName =
  | 'CertificateIssued'
  | 'CertificateRevoked'
  | 'IssuerGranted'
  | 'IssuerRevoked'
  | 'Upgraded'

export interface ChunkedEventQueryParams<TEventName extends RegistryEventName>
  extends LogRangeParams {
  readonly publicClient: PublicClient
  readonly contractAddress: Address
  readonly eventName: TEventName
  readonly args?: Record<string, unknown>
  readonly deployBlock: bigint
  readonly chunkSize?: number
}

interface RawEventLog {
  readonly eventName?: string
  readonly blockNumber: bigint | null
  readonly logIndex: number | null
  readonly transactionHash: Hex | null
  readonly args: Record<string, unknown>
}

/**
 * Splits an inclusive `[fromBlock, toBlock]` range into fixed-size block chunks.
 */
export function splitBlockRange(
  fromBlock: bigint,
  toBlock: bigint,
  chunkSize: number = DEFAULT_LOG_CHUNK_SIZE,
): BlockRange[] {
  if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
    throw new GatewayError(
      'CONFIG_INVALID',
      'Ukuran chunk block log harus berupa bilangan bulat positif.',
    )
  }

  if (fromBlock > toBlock) {
    return []
  }

  const ranges: BlockRange[] = []
  const step = BigInt(chunkSize)
  let cursor = fromBlock

  while (cursor <= toBlock) {
    const end = cursor + step - 1n
    const chunkEnd = end < toBlock ? end : toBlock
    ranges.push({ fromBlock: cursor, toBlock: chunkEnd })
    cursor = chunkEnd + 1n
  }

  return ranges
}

function isRangeLimitError(error: unknown): boolean {
  const message = getErrorMessage(error)
  return /block range|exceed maximum|max block range|too many results|query returned more than|range is too wide|limit exceeded/i.test(
    message,
  )
}

async function fetchRangeWithAdaptiveSplit(
  publicClient: PublicClient,
  contractAddress: Address,
  eventName: RegistryEventName,
  args: Record<string, unknown> | undefined,
  fromBlock: bigint,
  toBlock: bigint,
  signal?: AbortSignal,
): Promise<RawEventLog[]> {
  assertNotAborted(signal, 'Pemindaian event log dibatalkan.')

  try {
    const logs = await publicClient.getContractEvents({
      address: contractAddress,
      abi: certificateRegistryAbi,
      eventName,
      args: args as never,
      fromBlock,
      toBlock,
      strict: true,
    })
    return logs as unknown as RawEventLog[]
  } catch (error) {
    assertNotAborted(signal, 'Pemindaian event log dibatalkan.')

    const span = toBlock - fromBlock + 1n
    if (isRangeLimitError(error) && span > MIN_ADAPTIVE_CHUNK_SIZE) {
      const mid = fromBlock + (toBlock - fromBlock) / 2n
      const left = await fetchRangeWithAdaptiveSplit(
        publicClient,
        contractAddress,
        eventName,
        args,
        fromBlock,
        mid,
        signal,
      )
      const right = await fetchRangeWithAdaptiveSplit(
        publicClient,
        contractAddress,
        eventName,
        args,
        mid + 1n,
        toBlock,
        signal,
      )
      return [...left, ...right]
    }

    throw normalizeGatewayError(error)
  }
}

function compareLogsDescending(a: RawEventLog, b: RawEventLog): number {
  const blockA = a.blockNumber ?? 0n
  const blockB = b.blockNumber ?? 0n
  if (blockA !== blockB) {
    return blockB > blockA ? 1 : -1
  }
  return (b.logIndex ?? 0) - (a.logIndex ?? 0)
}

/**
 * Fetches contract event logs in fixed block chunks starting from `deployBlock`,
 * falling back to adaptive half-splitting if the RPC provider rejects chunk width.
 */
export async function fetchContractEventsChunked<TEventName extends RegistryEventName>(
  params: ChunkedEventQueryParams<TEventName>,
): Promise<RawEventLog[]> {
  const {
    publicClient,
    contractAddress,
    eventName,
    args,
    deployBlock,
    fromBlock,
    toBlock,
    chunkSize = DEFAULT_LOG_CHUNK_SIZE,
    signal,
  } = params

  assertNotAborted(signal, 'Pemindaian event log dibatalkan.')

  let latestBlock: bigint
  try {
    latestBlock = toBlock ?? (await publicClient.getBlockNumber({ cacheTime: 0 }))
  } catch (error) {
    throw normalizeGatewayError(error)
  }

  assertNotAborted(signal, 'Pemindaian event log dibatalkan.')

  const startBlock = fromBlock ?? deployBlock
  const chunks = splitBlockRange(startBlock, latestBlock, chunkSize)
  const collected: RawEventLog[] = []

  for (const chunk of chunks) {
    const chunkLogs = await fetchRangeWithAdaptiveSplit(
      publicClient,
      contractAddress,
      eventName,
      args,
      chunk.fromBlock,
      chunk.toBlock,
      signal,
    )
    collected.push(...chunkLogs)
  }

  return collected.sort(compareLogsDescending)
}

function baseLogFields(log: RawEventLog) {
  return {
    blockNumber: log.blockNumber ?? 0n,
    logIndex: log.logIndex ?? 0,
    txHash: (log.transactionHash ?? '0x') as Hex,
  }
}

export function mapCertificateIssuedLogs(logs: readonly RawEventLog[]): CertificateIssuedEvent[] {
  return logs.map((log) => ({
    ...baseLogFields(log),
    certificateId: log.args.certificateId as bigint,
    documentHash: log.args.documentHash as Bytes32,
    issuer: log.args.issuer as Address,
    recipientName: String(log.args.recipientName ?? ''),
    courseTitle: String(log.args.courseTitle ?? ''),
    issuerName: String(log.args.issuerName ?? ''),
    issuedAt: Number(log.args.issuedAt ?? 0),
    expiresAt: Number(log.args.expiresAt ?? 0),
  }))
}

export function mapCertificateRevokedLogs(logs: readonly RawEventLog[]): CertificateRevokedEvent[] {
  return logs.map((log) => ({
    ...baseLogFields(log),
    certificateId: log.args.certificateId as bigint,
    revokedBy: log.args.revokedBy as Address,
    revokedAt: Number(log.args.revokedAt ?? 0),
    reason: String(log.args.reason ?? ''),
  }))
}

export function mapIssuerGrantedLogs(logs: readonly RawEventLog[]): IssuerGrantedEvent[] {
  return logs.map((log) => ({
    ...baseLogFields(log),
    issuer: log.args.issuer as Address,
    grantedBy: log.args.grantedBy as Address,
  }))
}

export function mapIssuerRevokedLogs(logs: readonly RawEventLog[]): IssuerRevokedEvent[] {
  return logs.map((log) => ({
    ...baseLogFields(log),
    issuer: log.args.issuer as Address,
    revokedBy: log.args.revokedBy as Address,
  }))
}

export function mapContractUpgradedLogs(logs: readonly RawEventLog[]): ContractUpgradedEvent[] {
  return logs.map((log) => ({
    ...baseLogFields(log),
    implementation: log.args.implementation as Address,
  }))
}

export function mergeIssuerRoleEvents(
  granted: readonly IssuerGrantedEvent[],
  revoked: readonly IssuerRevokedEvent[],
): IssuerRoleEvent[] {
  const merged: IssuerRoleEvent[] = [
    ...granted.map((item) => ({ type: 'granted' as const, ...item })),
    ...revoked.map((item) => ({ type: 'revoked' as const, ...item })),
  ]

  return merged.sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) {
      return b.blockNumber > a.blockNumber ? 1 : -1
    }
    return b.logIndex - a.logIndex
  })
}
