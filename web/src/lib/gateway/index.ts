export {
  createGatewayPublicClient,
  createPublicGateway,
  createWalletGateway,
  type PublicGatewayDeps,
  resolveViemChain,
  type WalletGatewayDeps,
} from './client'
export {
  createGatewayWagmiConfig,
  gatewayConfig,
  getExplorerAddressUrl,
  getExplorerTxUrl,
  parseGatewayConfig,
  publicGateway,
  wagmiConfig,
  walletGateway,
} from './config'
export {
  type ContractErrorName,
  GatewayError,
  type GatewayErrorCode,
  type GatewayErrorDetails,
  normalizeGatewayError,
  shouldRetryGatewayQuery,
} from './errors'
export {
  type BlockRange,
  DEFAULT_LOG_CHUNK_SIZE,
  fetchContractEventsChunked,
  splitBlockRange,
} from './logs'
export type {
  Address,
  Bytes32,
  CertificateIssuedEvent,
  CertificateRecord,
  CertificateRevokedEvent,
  CertificateStatus,
  ContractUpgradedEvent,
  GatewayConfig,
  Hex,
  IssueCertificateInput,
  IssueCertificateResult,
  IssuerGrantedEvent,
  IssuerRevokedEvent,
  IssuerRoleEvent,
  LogRangeParams,
  PublicGatewayPort,
  ReadOptions,
  RoleStatus,
  SupportedChainId,
  TxExecutionResult,
  VerificationResult,
  WalletGatewayPort,
} from './ports'
export { SUPPORTED_CHAIN_IDS } from './ports'
export { gatewayKeys, type LogKeyFilters } from './queryKeys'
