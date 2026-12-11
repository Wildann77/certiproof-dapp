import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import {
  type PortalGatewayConfig,
  useResolvedGatewayClients,
} from '@/components/useResolvedGatewayClients'
import { isSameEvmAddress, isValidEvmAddress, isZeroEvmAddress } from '@/lib/format'
import {
  type Address,
  GatewayError,
  gatewayKeys,
  type IssuerRoleEvent,
  normalizeGatewayError,
  type PublicGatewayPort,
  type RoleStatus,
  type SupportedChainId,
  shouldRetryGatewayQuery,
  type TxExecutionResult,
  type WalletGatewayPort,
} from '@/lib/gateway'

export const ADMIN_LOGS_STALE_TIME_MS = 120_000

const FALLBACK_CHAIN_ID: SupportedChainId = 11155111
const FALLBACK_PROXY_ADDRESS: Address = '0x0000000000000000000000000000000000000000'

export type AdminGatewayConfig = PortalGatewayConfig

export interface ActiveIssuerEntry {
  readonly address: Address
  readonly grantedBy: Address
  readonly blockNumber: bigint
  readonly txHash: IssuerRoleEvent['txHash']
}

export type IssuerMutationAction = 'grant' | 'revoke'

export interface IssuerMutationState {
  readonly action: IssuerMutationAction
  readonly targetAddress: Address
  readonly phase: 'running' | 'success' | 'error'
  readonly result: TxExecutionResult | null
  readonly error: GatewayError | null
}

export interface UseAdminIssuersOptions {
  readonly roleStatus: RoleStatus
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: AdminGatewayConfig
}

/**
 * Derives currently active Authorized Issuers from `IssuerGranted`/`IssuerRevoked` logs
 * ordered newest-first, replaying chronologically from oldest to newest.
 */
export function deriveActiveIssuers(events: readonly IssuerRoleEvent[]): ActiveIssuerEntry[] {
  const activeByAddress = new Map<string, ActiveIssuerEntry>()
  const chronological = [...events].sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) {
      return a.blockNumber < b.blockNumber ? -1 : 1
    }
    return a.logIndex - b.logIndex
  })

  for (const event of chronological) {
    const key = event.issuer.toLowerCase()
    if (event.type === 'granted') {
      activeByAddress.set(key, {
        address: event.issuer,
        grantedBy: event.grantedBy,
        blockNumber: event.blockNumber,
        txHash: event.txHash,
      })
    } else {
      activeByAddress.delete(key)
    }
  }

  return [...activeByAddress.values()].sort((a, b) => {
    if (a.blockNumber !== b.blockNumber) {
      return b.blockNumber > a.blockNumber ? 1 : -1
    }
    return a.address.localeCompare(b.address)
  })
}

/** Validates an EVM wallet address for granting Authorized Issuer privileges. */
export function validateGrantIssuerAddress(
  rawAddress: string,
  activeIssuers: readonly ActiveIssuerEntry[],
):
  | { readonly ok: true; readonly address: Address }
  | { readonly ok: false; readonly message: string } {
  const trimmed = rawAddress.trim()
  if (!trimmed) {
    return { ok: false, message: 'Masukkan alamat wallet lembaga yang akan didaftarkan.' }
  }
  if (!isValidEvmAddress(trimmed)) {
    return {
      ok: false,
      message:
        'Format alamat Ethereum tidak valid. Harus diawali 0x dan sepanjang 40 karakter hex.',
    }
  }
  if (isZeroEvmAddress(trimmed)) {
    return { ok: false, message: 'Alamat wallet tidak boleh berupa alamat nol (0x000...000).' }
  }
  if (activeIssuers.some((entry) => isSameEvmAddress(entry.address, trimmed))) {
    return {
      ok: false,
      message: 'Alamat wallet ini sudah terdaftar sebagai Authorized Issuer aktif.',
    }
  }
  return { ok: true, address: trimmed }
}

/**
 * Reads `IssuerGranted`/`IssuerRevoked` role logs on demand and orchestrates `grantIssuer`
 * and `revokeIssuer` transactions with targeted TanStack Query invalidation.
 */
export function useAdminIssuers({
  roleStatus,
  publicGateway: injectedPublicGateway,
  walletGateway: injectedWalletGateway,
  config: injectedConfig,
}: UseAdminIssuersOptions) {
  const queryClient = useQueryClient()

  const {
    config,
    configError,
    publicGateway: resolvedPublicGateway,
    walletGateway: resolvedWalletGateway,
  } = useResolvedGatewayClients({
    config: injectedConfig,
    publicGateway: injectedPublicGateway,
    walletGateway: injectedWalletGateway,
  })

  const chainId = config?.chainId ?? FALLBACK_CHAIN_ID
  const contractAddress = config?.contractAddress ?? FALLBACK_PROXY_ADDRESS

  const roleLogsQuery = useQuery({
    queryKey: gatewayKeys.issuerRoleLogs(chainId, contractAddress, {
      connectedAddress: roleStatus.address,
    }),
    queryFn: ({ signal }) => {
      if (!resolvedPublicGateway) {
        return Promise.resolve<readonly IssuerRoleEvent[]>([])
      }
      return resolvedPublicGateway.getIssuerRoleLogs({ signal })
    },
    enabled: Boolean(resolvedPublicGateway && config),
    staleTime: ADMIN_LOGS_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  })

  const roleEvents = roleLogsQuery.data ?? []
  const activeIssuers = useMemo(() => deriveActiveIssuers(roleEvents), [roleEvents])

  const [mutationState, setMutationState] = useState<IssuerMutationState | null>(null)

  const invalidateIssuerState = useCallback(
    async (targetAddress: Address) => {
      if (!config) return
      await Promise.allSettled([
        queryClient.invalidateQueries({
          queryKey: gatewayKeys.logsRoot(config.chainId, config.contractAddress),
        }),
        queryClient.invalidateQueries({
          queryKey: gatewayKeys.logsRoot(
            config.chainId,
            config.contractAddress,
            roleStatus.address,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: gatewayKeys.roleRoot(config.chainId, config.contractAddress, targetAddress),
        }),
        queryClient.invalidateQueries({
          queryKey: gatewayKeys.roleRoot(
            config.chainId,
            config.contractAddress,
            roleStatus.address,
          ),
        }),
      ])
    },
    [config, queryClient, roleStatus.address],
  )

  const issuerMutation = useMutation({
    mutationFn: async ({
      action,
      targetAddress,
    }: {
      readonly action: IssuerMutationAction
      readonly targetAddress: Address
    }): Promise<TxExecutionResult> => {
      if (!resolvedWalletGateway) {
        throw (
          configError ??
          new GatewayError('CONFIG_INVALID', 'Konfigurasi Wallet Gateway belum siap.')
        )
      }
      return action === 'grant'
        ? resolvedWalletGateway.grantIssuer(targetAddress)
        : resolvedWalletGateway.revokeIssuer(targetAddress)
    },
  })

  const runIssuerAction = useCallback(
    async (action: IssuerMutationAction, targetAddress: Address): Promise<boolean> => {
      setMutationState({
        action,
        targetAddress,
        phase: 'running',
        result: null,
        error: null,
      })

      try {
        const result = await issuerMutation.mutateAsync({ action, targetAddress })
        setMutationState({
          action,
          targetAddress,
          phase: 'success',
          result,
          error: null,
        })
        await invalidateIssuerState(targetAddress)
        return true
      } catch (error) {
        setMutationState({
          action,
          targetAddress,
          phase: 'error',
          result: null,
          error: normalizeGatewayError(error),
        })
        return false
      }
    },
    [invalidateIssuerState, issuerMutation],
  )

  const clearMutationState = useCallback(() => {
    setMutationState(null)
  }, [])

  const logsError = useMemo(() => {
    if (configError) return configError
    return roleLogsQuery.error ? normalizeGatewayError(roleLogsQuery.error) : null
  }, [configError, roleLogsQuery.error])

  return {
    config,
    configError,
    roleEvents,
    activeIssuers,
    isLoadingLogs: Boolean(resolvedPublicGateway && config && roleLogsQuery.isPending),
    isFetchingLogs: roleLogsQuery.isFetching,
    logsError,
    refetchLogs: () => void roleLogsQuery.refetch(),
    mutationState,
    isSubmitting: issuerMutation.isPending || mutationState?.phase === 'running',
    grantIssuer: (targetAddress: Address) => runIssuerAction('grant', targetAddress),
    revokeIssuer: (targetAddress: Address) => runIssuerAction('revoke', targetAddress),
    clearMutationState,
  }
}
