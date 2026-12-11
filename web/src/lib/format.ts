import type { Address } from '@/lib/gateway'

const textEncoder = new TextEncoder()

export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000' as Address
const EVM_ADDRESS_PATTERN = /^0x[0-9a-fA-F]{40}$/

/** Returns exact UTF-8 byte length matching Solidity `bytes(value).length` checks. */
export function getUtf8ByteLength(value: string): number {
  return textEncoder.encode(value).length
}

/** Formats a Unix timestamp (seconds) in Indonesian locale with WIB timezone. */
export function formatUnixTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '-'
  }
  const formatted = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(seconds * 1000))
  return `${formatted} WIB`
}

/** Shortens a hex address or hash for compact display while preserving prefix and suffix. */
export function truncateHex(value: string, head = 6, tail = 4): string {
  if (value.length <= head + tail + 2) {
    return value
  }
  return `${value.slice(0, head)}…${value.slice(-tail)}`
}

/** Checks whether a string is a syntactically valid 20-byte EVM hex address. */
export function isValidEvmAddress(value: string): value is Address {
  return EVM_ADDRESS_PATTERN.test(value.trim())
}

/** Checks whether an EVM address equals the zero address (`0x000...000`). */
export function isZeroEvmAddress(value: string): boolean {
  return value.trim().toLowerCase() === ZERO_ADDRESS
}

/** Case-insensitive comparison for two EVM hex addresses. */
export function isSameEvmAddress(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  if (!a || !b) return false
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

function normalizeExplorerBase(explorerUrl: string | undefined): string | null {
  const base = explorerUrl?.trim().replace(/\/+$/, '')
  return base || null
}

/** Builds a Block Explorer transaction URL when both `explorerUrl` and `txHash` are available. */
export function buildExplorerTxUrl(
  explorerUrl: string | undefined,
  txHash?: string | null,
): string | null {
  const base = normalizeExplorerBase(explorerUrl)
  if (!base || !txHash?.startsWith('0x')) {
    return null
  }
  return `${base}/tx/${txHash}`
}

/** Builds a Block Explorer address URL when both `explorerUrl` and `address` are available. */
export function buildExplorerAddressUrl(
  explorerUrl: string | undefined,
  address?: string | null,
): string | null {
  const base = normalizeExplorerBase(explorerUrl)
  if (!base || !address?.startsWith('0x')) {
    return null
  }
  return `${base}/address/${address}`
}
