import { type ReactNode, useMemo } from 'react'
import { type Config, WagmiProvider } from 'wagmi'
import { getWagmiConfig } from './wallet'

export interface GatewayWalletProviderProps {
  readonly children: ReactNode
  readonly config?: Config
}

/**
 * Portal-scoped Wagmi provider keeping EIP-6963 Wallet state isolated from public routes.
 */
export function GatewayWalletProvider({ children, config }: GatewayWalletProviderProps) {
  const resolvedConfig = useMemo(() => config ?? getWagmiConfig(), [config])
  return <WagmiProvider config={resolvedConfig}>{children}</WagmiProvider>
}
