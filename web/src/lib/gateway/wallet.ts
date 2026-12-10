import { type Config, createConfig, http } from 'wagmi'
import { getAccount, getWalletClient as getWagmiWalletClient } from 'wagmi/actions'
import { createWalletGateway, resolveViemChain } from './client'
import { getDefaultPublicClient, getGatewayConfig, registerGatewayResetHook } from './config'
import type { GatewayConfig } from './ports'

let cachedWagmiConfig: Config | null = null
let cachedWalletGateway: ReturnType<typeof createWalletGateway> | null = null

registerGatewayResetHook(() => {
  cachedWagmiConfig = null
  cachedWalletGateway = null
})

/**
 * Creates a client-only Wagmi config with EIP-6963 multi-injected provider discovery.
 */
export function createGatewayWagmiConfig(config: GatewayConfig): Config {
  const chain = resolveViemChain(config.chainId)
  return createConfig({
    chains: [chain],
    transports: {
      [chain.id]: http(config.rpcUrl),
    },
    multiInjectedProviderDiscovery: true,
    ssr: false,
  })
}

/**
 * Lazily creates and caches the client-only Wagmi config on first access.
 */
export function getWagmiConfig(): Config {
  if (!cachedWagmiConfig) {
    cachedWagmiConfig = createGatewayWagmiConfig(getGatewayConfig())
  }
  return cachedWagmiConfig
}

/**
 * Lazily creates and caches the Wallet-backed Write Gateway adapter.
 */
export function getWalletGateway() {
  if (!cachedWalletGateway) {
    cachedWalletGateway = createWalletGateway({
      publicClient: getDefaultPublicClient(),
      config: getGatewayConfig(),
      getWalletClient: async () => {
        const config = getWagmiConfig()
        const account = getAccount(config)
        if (!account.isConnected) {
          return null
        }
        return getWagmiWalletClient(config)
      },
    })
  }
  return cachedWalletGateway
}
