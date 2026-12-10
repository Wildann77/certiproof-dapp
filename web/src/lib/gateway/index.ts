export {
  createWalletGateway,
  type WalletGatewayDeps,
} from './client'
export type {
  IssueCertificateInput,
  IssueCertificateResult,
  IssuerGrantedEvent,
  IssuerRevokedEvent,
  IssuerRoleEvent,
  TxExecutionResult,
  WalletGatewayPort,
} from './ports'
export {
  GatewayWalletProvider,
  type GatewayWalletProviderProps,
} from './provider'
export * from './public'
export {
  createGatewayWagmiConfig,
  getWagmiConfig,
  getWalletGateway,
} from './wallet'
