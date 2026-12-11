export {
  createWalletGateway,
  type WalletGatewayDeps,
} from './client'
export type {
  IssueCertificateInput,
  IssueCertificateOptions,
  IssueCertificateResult,
  IssueCertificateStage,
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
  ROLE_STALE_TIME_MS,
  type RoleStatusQueryParams,
  type RoleSummary,
  type RoleSummaryKey,
  roleStatusQueryOptions,
  summarizeRoleStatus,
  type UseRoleStatusOptions,
  type UseRoleStatusQueryOptions,
  useRoleStatus,
  useRoleStatusQuery,
  useWalletSession,
  type WalletConnectorInfo,
  type WalletSessionState,
} from './useRoleStatus'
export {
  createGatewayWagmiConfig,
  getWagmiConfig,
  getWalletGateway,
} from './wallet'
