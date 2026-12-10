import { getAddress, isAddress, zeroAddress } from 'viem'
import { createGatewayPublicClient, createPublicGateway } from './client'
import { GatewayError } from './errors'
import { DEFAULT_LOG_CHUNK_SIZE } from './logs'
import {
  type Address,
  type GatewayConfig,
  type Hex,
  SUPPORTED_CHAIN_IDS,
  type SupportedChainId,
} from './ports'

export const MIN_RECOMMENDED_CHUNK_SIZE = 5_000
export const MAX_RECOMMENDED_CHUNK_SIZE = 10_000

function requireNonEmptyEnv(env: Record<string, string | undefined>, key: string): string {
  const value = env[key]?.trim()
  if (!value) {
    throw new GatewayError('CONFIG_INVALID', `Variabel lingkungan ${key} wajib diisi.`)
  }
  return value
}

function parseHttpUrl(value: string, key: string): string {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new GatewayError('CONFIG_INVALID', `Variabel ${key} bukan URL yang valid.`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new GatewayError(
      'CONFIG_INVALID',
      `Variabel ${key} harus menggunakan protokol http/https.`,
    )
  }
  return value.replace(/\/+$/, '')
}

function parseChainId(raw: string): SupportedChainId {
  const chainId = Number(raw)
  if (!Number.isInteger(chainId) || !SUPPORTED_CHAIN_IDS.includes(chainId as SupportedChainId)) {
    throw new GatewayError(
      'CONFIG_INVALID',
      `VITE_CHAIN_ID harus 31337 (Anvil) atau 11155111 (Sepolia), diterima: "${raw}".`,
    )
  }
  return chainId as SupportedChainId
}

function parseContractAddress(raw: string): Address {
  if (!isAddress(raw, { strict: false })) {
    throw new GatewayError(
      'CONFIG_INVALID',
      'VITE_CONTRACT_ADDRESS bukan alamat kontrak EVM yang valid.',
    )
  }
  const normalized = getAddress(raw)
  if (normalized === zeroAddress) {
    throw new GatewayError('CONFIG_INVALID', 'VITE_CONTRACT_ADDRESS tidak boleh berupa alamat nol.')
  }
  return normalized
}

function parseDeployBlock(raw: string): bigint {
  if (!/^\d+$/.test(raw)) {
    throw new GatewayError(
      'CONFIG_INVALID',
      'VITE_DEPLOY_BLOCK harus berupa bilangan bulat non-negatif.',
    )
  }
  return BigInt(raw)
}

function parseLogChunkSize(raw: string | undefined): number {
  const trimmed = raw?.trim()
  if (!trimmed) {
    return DEFAULT_LOG_CHUNK_SIZE
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new GatewayError(
      'CONFIG_INVALID',
      'VITE_LOG_CHUNK_SIZE harus berupa bilangan bulat positif.',
    )
  }
  const parsed = Number(trimmed)
  if (parsed < MIN_RECOMMENDED_CHUNK_SIZE || parsed > MAX_RECOMMENDED_CHUNK_SIZE) {
    throw new GatewayError(
      'CONFIG_INVALID',
      `VITE_LOG_CHUNK_SIZE harus berada di rentang ${MIN_RECOMMENDED_CHUNK_SIZE}–${MAX_RECOMMENDED_CHUNK_SIZE}.`,
    )
  }
  return parsed
}

/**
 * Validates `VITE_*` gateway environment configuration and fails fast on missing or invalid values.
 */
export function parseGatewayConfig(rawEnv: Record<string, string | undefined>): GatewayConfig {
  const chainId = parseChainId(requireNonEmptyEnv(rawEnv, 'VITE_CHAIN_ID'))
  const rpcUrl = parseHttpUrl(requireNonEmptyEnv(rawEnv, 'VITE_RPC_URL'), 'VITE_RPC_URL')
  const contractAddress = parseContractAddress(requireNonEmptyEnv(rawEnv, 'VITE_CONTRACT_ADDRESS'))
  const deployBlock = parseDeployBlock(requireNonEmptyEnv(rawEnv, 'VITE_DEPLOY_BLOCK'))
  const rawExplorer = rawEnv.VITE_EXPLORER_URL?.trim()
  const explorerUrl = rawExplorer ? parseHttpUrl(rawExplorer, 'VITE_EXPLORER_URL') : undefined
  const logChunkSize = parseLogChunkSize(rawEnv.VITE_LOG_CHUNK_SIZE)

  return {
    chainId,
    rpcUrl,
    contractAddress,
    deployBlock,
    explorerUrl,
    logChunkSize,
  }
}

export function getExplorerTxUrl(explorerUrl: string | undefined, txHash: Hex): string | null {
  if (!explorerUrl) return null
  return `${explorerUrl.replace(/\/+$/, '')}/tx/${txHash}`
}

export function getExplorerAddressUrl(
  explorerUrl: string | undefined,
  address: Address,
): string | null {
  if (!explorerUrl) return null
  return `${explorerUrl.replace(/\/+$/, '')}/address/${address}`
}

let cachedGatewayConfig: GatewayConfig | null = null
let cachedPublicClient: ReturnType<typeof createGatewayPublicClient> | null = null
let cachedPublicGateway: ReturnType<typeof createPublicGateway> | null = null
const resetHooks = new Set<() => void>()

export function registerGatewayResetHook(hook: () => void): void {
  resetHooks.add(hook)
}

/**
 * Lazily validates and caches `VITE_*` gateway environment configuration on first access.
 */
export function getGatewayConfig(): GatewayConfig {
  if (!cachedGatewayConfig) {
    cachedGatewayConfig = parseGatewayConfig(
      import.meta.env as unknown as Record<string, string | undefined>,
    )
  }
  return cachedGatewayConfig
}

export function getDefaultPublicClient() {
  if (!cachedPublicClient) {
    cachedPublicClient = createGatewayPublicClient(getGatewayConfig())
  }
  return cachedPublicClient
}

/**
 * Lazily creates and caches the read-only Public Gateway adapter.
 */
export function getPublicGateway() {
  if (!cachedPublicGateway) {
    cachedPublicGateway = createPublicGateway({
      publicClient: getDefaultPublicClient(),
      config: getGatewayConfig(),
    })
  }
  return cachedPublicGateway
}

/**
 * Clears cached lazy gateway singletons (intended for isolated unit tests).
 */
export function resetGatewayConfigCache(): void {
  cachedGatewayConfig = null
  cachedPublicClient = null
  cachedPublicGateway = null
  for (const hook of resetHooks) {
    hook()
  }
}
