import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { useResolvedGatewayClients } from '@/components/useResolvedGatewayClients'
import { isSameEvmAddress, isValidEvmAddress, isZeroEvmAddress } from '@/lib/format'
import {
  type Address,
  type ContractUpgradedEvent,
  GatewayError,
  gatewayKeys,
  normalizeGatewayError,
  type PublicGatewayPort,
  type RoleStatus,
  type SupportedChainId,
  shouldRetryGatewayQuery,
  type TxExecutionResult,
  type WalletGatewayPort,
} from '@/lib/gateway'
import { ADMIN_LOGS_STALE_TIME_MS, type AdminGatewayConfig } from './useAdminIssuers'

const FALLBACK_CHAIN_ID: SupportedChainId = 11155111
const FALLBACK_PROXY_ADDRESS: Address = '0x0000000000000000000000000000000000000000'

export type OwnershipAction = 'transfer' | 'accept'

export interface OwnershipTxState {
  readonly action: OwnershipAction
  readonly targetAddress?: Address
  readonly phase: 'running' | 'success' | 'error'
  readonly result: TxExecutionResult | null
  readonly error: GatewayError | null
}

export interface UseAdminOwnershipOptions {
  readonly roleStatus: RoleStatus
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: AdminGatewayConfig
}

/** Validates a candidate new Owner address for two-step UUPS ownership transfer. */
export function validateNewOwnerAddress(
  rawAddress: string,
  currentOwner: Address,
):
  | { readonly ok: true; readonly address: Address }
  | { readonly ok: false; readonly message: string } {
  const trimmed = rawAddress.trim()
  if (!trimmed) {
    return { ok: false, message: 'Masukkan alamat wallet calon Owner baru.' }
  }
  if (!isValidEvmAddress(trimmed)) {
    return {
      ok: false,
      message:
        'Format alamat Ethereum tidak valid. Harus diawali 0x dan sepanjang 40 karakter hex.',
    }
  }
  if (isZeroEvmAddress(trimmed)) {
    return { ok: false, message: 'Calon Owner tidak boleh berupa alamat nol (0x000...000).' }
  }
  if (isSameEvmAddress(trimmed, currentOwner)) {
    return { ok: false, message: 'Alamat calon Owner baru sama dengan Owner aktif saat ini.' }
  }
  return { ok: true, address: trimmed }
}

/**
 * Orchestrates 2-step ownership transfer (`transferOwnership` & `acceptOwnership`)
 * and reads UUPS `Upgraded` implementation history on demand.
 */
export function useAdminOwnership({
  roleStatus,
  publicGateway: injectedPublicGateway,
  walletGateway: injectedWalletGateway,
  config: injectedConfig,
}: UseAdminOwnershipOptions) {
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

  const upgradeLogsQuery = useQuery({
    queryKey: gatewayKeys.upgradedLogs(chainId, contractAddress, {
      connectedAddress: roleStatus.address,
    }),
    queryFn: ({ signal }) => {
      if (!resolvedPublicGateway) {
        return Promise.resolve<readonly ContractUpgradedEvent[]>([])
      }
      return resolvedPublicGateway.getUpgradedLogs({ signal })
    },
    enabled: Boolean(resolvedPublicGateway && config && roleStatus.isOwner),
    staleTime: ADMIN_LOGS_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  })

  const [txState, setTxState] = useState<OwnershipTxState | null>(null)

  const ownershipMutation = useMutation({
    mutationFn: async (
      payload:
        | { readonly action: 'transfer'; readonly newOwner: Address }
        | { readonly action: 'accept' },
    ): Promise<TxExecutionResult> => {
      if (!resolvedWalletGateway) {
        throw (
          configError ??
          new GatewayError('CONFIG_INVALID', 'Konfigurasi Wallet Gateway belum siap.')
        )
      }
      return payload.action === 'transfer'
        ? resolvedWalletGateway.transferOwnership(payload.newOwner)
        : resolvedWalletGateway.acceptOwnership()
    },
  })

  const invalidateOwnershipCaches = useCallback(
    async (candidateAddress?: Address) => {
      if (!config) return
      const invalidations: Promise<void>[] = [
        queryClient.invalidateQueries({
          queryKey: gatewayKeys.roleRoot(
            config.chainId,
            config.contractAddress,
            roleStatus.address,
          ),
        }),
        queryClient.invalidateQueries({
          queryKey: gatewayKeys.roleRoot(config.chainId, config.contractAddress, roleStatus.owner),
        }),
      ]
      if (roleStatus.pendingOwner) {
        invalidations.push(
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.roleRoot(
              config.chainId,
              config.contractAddress,
              roleStatus.pendingOwner,
            ),
          }),
        )
      }
      if (candidateAddress) {
        invalidations.push(
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.roleRoot(
              config.chainId,
              config.contractAddress,
              candidateAddress,
            ),
          }),
        )
      }
      await Promise.allSettled(invalidations)
    },
    [config, queryClient, roleStatus.address, roleStatus.owner, roleStatus.pendingOwner],
  )

  const initiateTransfer = useCallback(
    async (newOwner: Address): Promise<boolean> => {
      setTxState({
        action: 'transfer',
        targetAddress: newOwner,
        phase: 'running',
        result: null,
        error: null,
      })

      try {
        const result = await ownershipMutation.mutateAsync({ action: 'transfer', newOwner })
        setTxState({
          action: 'transfer',
          targetAddress: newOwner,
          phase: 'success',
          result,
          error: null,
        })
        await invalidateOwnershipCaches(newOwner)
        return true
      } catch (error) {
        setTxState({
          action: 'transfer',
          targetAddress: newOwner,
          phase: 'error',
          result: null,
          error: normalizeGatewayError(error),
        })
        return false
      }
    },
    [invalidateOwnershipCaches, ownershipMutation],
  )

  const acceptOwnership = useCallback(async (): Promise<boolean> => {
    setTxState({
      action: 'accept',
      phase: 'running',
      result: null,
      error: null,
    })

    try {
      const result = await ownershipMutation.mutateAsync({ action: 'accept' })
      setTxState({
        action: 'accept',
        phase: 'success',
        result,
        error: null,
      })
      await invalidateOwnershipCaches()
      return true
    } catch (error) {
      setTxState({
        action: 'accept',
        phase: 'error',
        result: null,
        error: normalizeGatewayError(error),
      })
      return false
    }
  }, [invalidateOwnershipCaches, ownershipMutation])

  const clearTxState = useCallback(() => {
    setTxState(null)
  }, [])

  const upgradeLogsError = useMemo(() => {
    if (configError) return configError
    return upgradeLogsQuery.error ? normalizeGatewayError(upgradeLogsQuery.error) : null
  }, [configError, upgradeLogsQuery.error])

  return {
    config,
    configError,
    txState,
    isSubmitting: ownershipMutation.isPending || txState?.phase === 'running',
    initiateTransfer,
    acceptOwnership,
    clearTxState,
    upgradeEvents: upgradeLogsQuery.data ?? [],
    isLoadingUpgrades: Boolean(resolvedPublicGateway && config && upgradeLogsQuery.isPending),
    isFetchingUpgrades: upgradeLogsQuery.isFetching,
    upgradeLogsError,
    refetchUpgrades: () => void upgradeLogsQuery.refetch(),
  }
}
