import { queryOptions, skipToken, useQuery } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { useAccount, useConnect, useConnectors, useDisconnect, useSwitchChain } from 'wagmi'
import { getGatewayConfig, getPublicGateway } from './config'
import { GatewayError, normalizeGatewayError, shouldRetryGatewayQuery } from './errors'
import type {
  Address,
  GatewayConfig,
  PublicGatewayPort,
  RoleStatus,
  SupportedChainId,
} from './ports'
import { gatewayKeys } from './queryKeys'

export const ROLE_STALE_TIME_MS = 60_000

const FALLBACK_CHAIN_ID: SupportedChainId = 11155111
const FALLBACK_PROXY_ADDRESS: Address = '0x0000000000000000000000000000000000000000'

export interface WalletConnectorInfo {
  readonly id: string
  readonly name: string
}

export interface WalletSessionState {
  readonly isConnected: boolean
  readonly address: Address | null
  readonly activeChainId: number | null
  readonly targetChainId: SupportedChainId
  readonly isWrongChain: boolean
  readonly connectors: readonly WalletConnectorInfo[]
  readonly isConnecting: boolean
  readonly isSwitchingNetwork: boolean
  readonly actionError: GatewayError | null
  readonly connectWallet: (connectorId?: string) => Promise<void>
  readonly disconnectWallet: () => void
  readonly switchToTargetChain: () => Promise<void>
  readonly clearActionError: () => void
}

export type RoleSummaryKey =
  | 'disconnected'
  | 'owner-issuer'
  | 'owner'
  | 'issuer'
  | 'pending-owner'
  | 'unauthorized'

export interface RoleSummary {
  readonly key: RoleSummaryKey
  readonly label:
    | 'Belum Terhubung'
    | 'Owner · Authorized Issuer'
    | 'Owner'
    | 'Authorized Issuer'
    | 'Calon Owner'
    | 'Tidak Terotorisasi'
  readonly isOwner: boolean
  readonly isIssuer: boolean
  readonly isPendingOwner: boolean
}

export interface RoleStatusQueryParams {
  readonly gateway: PublicGatewayPort
  readonly chainId: SupportedChainId
  readonly contractAddress: Address
  readonly connectedAddress?: Address | null
}

/**
 * Builds TanStack Query options for reading on-chain `owner`, `pendingOwner`, and `isIssuer`
 * bound to `(chainId, proxyAddress, connectedAddress)`.
 */
export function roleStatusQueryOptions({
  gateway,
  chainId,
  contractAddress,
  connectedAddress,
}: RoleStatusQueryParams) {
  return queryOptions({
    queryKey: connectedAddress
      ? gatewayKeys.roleStatus(chainId, contractAddress, connectedAddress)
      : [...gatewayKeys.scope(chainId, contractAddress), 'role', 'disconnected'],
    queryFn: connectedAddress
      ? ({ signal }) => gateway.getRoleStatus(connectedAddress, { signal })
      : skipToken,
    staleTime: ROLE_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  })
}

/** Maps raw `RoleStatus` and connection state to a normalized role summary. */
export function summarizeRoleStatus(
  roleStatus: RoleStatus | null | undefined,
  isConnected: boolean,
): RoleSummary {
  if (!isConnected || !roleStatus) {
    return {
      key: 'disconnected',
      label: 'Belum Terhubung',
      isOwner: false,
      isIssuer: false,
      isPendingOwner: false,
    }
  }

  if (roleStatus.isOwner && roleStatus.isIssuer) {
    return {
      key: 'owner-issuer',
      label: 'Owner · Authorized Issuer',
      isOwner: true,
      isIssuer: true,
      isPendingOwner: roleStatus.isPendingOwner,
    }
  }

  if (roleStatus.isOwner) {
    return {
      key: 'owner',
      label: 'Owner',
      isOwner: true,
      isIssuer: false,
      isPendingOwner: roleStatus.isPendingOwner,
    }
  }

  if (roleStatus.isIssuer) {
    return {
      key: 'issuer',
      label: 'Authorized Issuer',
      isOwner: false,
      isIssuer: true,
      isPendingOwner: roleStatus.isPendingOwner,
    }
  }

  if (roleStatus.isPendingOwner) {
    return {
      key: 'pending-owner',
      label: 'Calon Owner',
      isOwner: false,
      isIssuer: false,
      isPendingOwner: true,
    }
  }

  return {
    key: 'unauthorized',
    label: 'Tidak Terotorisasi',
    isOwner: false,
    isIssuer: false,
    isPendingOwner: false,
  }
}

export interface UseRoleStatusQueryOptions {
  readonly address?: Address | null
  readonly gateway?: PublicGatewayPort
  readonly config?: GatewayConfig | null
}

/**
 * Pure TanStack Query hook reading on-chain role status for an address against the target chain RPC.
 * Isolated from Wagmi connection hooks for predictable unit testing.
 */
export function useRoleStatusQuery({
  address,
  gateway: injectedGateway,
  config: injectedConfig,
}: UseRoleStatusQueryOptions) {
  const { config, configError } = useMemo(() => {
    if (injectedConfig) {
      return { config: injectedConfig, configError: null as GatewayError | null }
    }
    try {
      return { config: getGatewayConfig(), configError: null as GatewayError | null }
    } catch (error) {
      return { config: null, configError: normalizeGatewayError(error) }
    }
  }, [injectedConfig])

  const resolvedGateway = useMemo(() => {
    if (injectedGateway) return injectedGateway
    if (!config) return null
    try {
      return getPublicGateway()
    } catch {
      return null
    }
  }, [injectedGateway, config])

  const query = useQuery({
    ...roleStatusQueryOptions({
      gateway: resolvedGateway as PublicGatewayPort,
      chainId: config?.chainId ?? FALLBACK_CHAIN_ID,
      contractAddress: config?.contractAddress ?? FALLBACK_PROXY_ADDRESS,
      connectedAddress: resolvedGateway && config && address ? address : null,
    }),
    enabled: Boolean(resolvedGateway && config && address),
  })

  const normalizedError = useMemo(() => {
    if (configError) return configError
    return query.error ? normalizeGatewayError(query.error) : null
  }, [configError, query.error])

  return {
    config,
    configError,
    roleStatus: query.data ?? null,
    isLoading: Boolean(address && resolvedGateway && query.isPending),
    isFetching: query.isFetching,
    error: normalizedError,
    refetch: query.refetch,
  }
}

/**
 * Wagmi-backed Wallet session hook exposing EIP-6963 connectors, active chain mismatch detection,
 * and normalized error handling for connect and network switch actions.
 */
export function useWalletSession(targetChainIdOverride?: SupportedChainId): WalletSessionState {
  const targetChainId = useMemo(() => {
    if (targetChainIdOverride) return targetChainIdOverride
    try {
      return getGatewayConfig().chainId
    } catch {
      return FALLBACK_CHAIN_ID
    }
  }, [targetChainIdOverride])

  const account = useAccount()
  const connectors = useConnectors()
  const { connectAsync, isPending: isConnecting } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChainAsync, isPending: isSwitchingNetwork } = useSwitchChain()
  const [actionError, setActionError] = useState<GatewayError | null>(null)

  const connectedAddress = account.isConnected && account.address ? account.address : null
  const activeChainId = account.isConnected ? (account.chainId ?? null) : null
  const isWrongChain =
    Boolean(connectedAddress) && activeChainId !== null && activeChainId !== targetChainId

  const connectorList = useMemo<readonly WalletConnectorInfo[]>(
    () => connectors.map((connector) => ({ id: connector.id, name: connector.name })),
    [connectors],
  )

  const clearActionError = useCallback(() => {
    setActionError(null)
  }, [])

  const connectWallet = useCallback(
    async (connectorId?: string) => {
      setActionError(null)
      const targetConnector = connectorId
        ? connectors.find((item) => item.id === connectorId)
        : connectors[0]

      if (!targetConnector) {
        setActionError(
          new GatewayError(
            'WALLET_NOT_CONNECTED',
            'Ekstensi Wallet (EIP-6963) belum terdeteksi di browser ini. Pasang MetaMask atau wallet kompatibel lalu muat ulang halaman.',
            { isRetryable: false },
          ),
        )
        return
      }

      try {
        await connectAsync({ connector: targetConnector })
      } catch (error) {
        setActionError(normalizeGatewayError(error))
      }
    },
    [connectors, connectAsync],
  )

  const disconnectWallet = useCallback(() => {
    setActionError(null)
    disconnect()
  }, [disconnect])

  const switchToTargetChain = useCallback(async () => {
    setActionError(null)
    try {
      await switchChainAsync({ chainId: targetChainId })
    } catch (error) {
      setActionError(normalizeGatewayError(error))
    }
  }, [switchChainAsync, targetChainId])

  return {
    isConnected: Boolean(connectedAddress),
    address: connectedAddress,
    activeChainId,
    targetChainId,
    isWrongChain,
    connectors: connectorList,
    isConnecting,
    isSwitchingNetwork,
    actionError,
    connectWallet,
    disconnectWallet,
    switchToTargetChain,
    clearActionError,
  }
}

export interface UseRoleStatusOptions {
  readonly gateway?: PublicGatewayPort
  readonly config?: GatewayConfig
}

/**
 * Combined portal hook providing EIP-6963 wallet session, target network check,
 * and on-chain `Owner` / `Authorized Issuer` / `PendingOwner` role resolution.
 */
export function useRoleStatus(options: UseRoleStatusOptions = {}) {
  const session = useWalletSession(options.config?.chainId)
  const roleQuery = useRoleStatusQuery({
    address: session.address,
    gateway: options.gateway,
    config: options.config,
  })

  const roleSummary = useMemo(
    () => summarizeRoleStatus(roleQuery.roleStatus, session.isConnected),
    [roleQuery.roleStatus, session.isConnected],
  )

  return {
    session,
    config: roleQuery.config,
    configError: roleQuery.configError,
    roleStatus: roleQuery.roleStatus,
    roleSummary,
    isLoading: roleQuery.isLoading,
    isFetching: roleQuery.isFetching,
    error: roleQuery.error,
    refetch: roleQuery.refetch,
  }
}
