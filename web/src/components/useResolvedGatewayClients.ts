import { useMemo } from 'react'
import {
  type GatewayConfig,
  type GatewayError,
  getGatewayConfig,
  getPublicGateway,
  getWalletGateway,
  normalizeGatewayError,
  type PublicGatewayPort,
  type WalletGatewayPort,
} from '@/lib/gateway'

export type PortalGatewayConfig = Pick<GatewayConfig, 'chainId' | 'contractAddress' | 'explorerUrl'>

export interface UseResolvedGatewayClientsOptions {
  readonly config?: PortalGatewayConfig
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
}

/**
 * Resolves lazy Gateway config, PublicGatewayPort, and WalletGatewayPort with
 * injected test-double overrides and normalized config errors.
 */
export function useResolvedGatewayClients({
  config: injectedConfig,
  publicGateway: injectedPublicGateway,
  walletGateway: injectedWalletGateway,
}: UseResolvedGatewayClientsOptions) {
  const { config, configError } = useMemo(() => {
    if (injectedConfig) {
      return { config: injectedConfig, configError: null as GatewayError | null }
    }
    try {
      const resolved = getGatewayConfig()
      return {
        config: {
          chainId: resolved.chainId,
          contractAddress: resolved.contractAddress,
          explorerUrl: resolved.explorerUrl,
        } satisfies PortalGatewayConfig,
        configError: null as GatewayError | null,
      }
    } catch (error) {
      return { config: null, configError: normalizeGatewayError(error) }
    }
  }, [injectedConfig])

  const publicGateway = useMemo(() => {
    if (injectedPublicGateway) return injectedPublicGateway
    if (!config) return null
    try {
      return getPublicGateway()
    } catch {
      return null
    }
  }, [injectedPublicGateway, config])

  const walletGateway = useMemo(() => {
    if (injectedWalletGateway) return injectedWalletGateway
    if (!config) return null
    try {
      return getWalletGateway()
    } catch {
      return null
    }
  }, [injectedWalletGateway, config])

  return { config, configError, publicGateway, walletGateway }
}
