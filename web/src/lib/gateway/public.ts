export {
  createGatewayPublicClient,
  createPublicGateway,
  type PublicGatewayDeps,
  resolveViemChain,
} from './client'
export {
  getExplorerAddressUrl,
  getExplorerTxUrl,
  getGatewayConfig,
  getPublicGateway,
  parseGatewayConfig,
  resetGatewayConfigCache,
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
  LogRangeParams,
  PublicGatewayPort,
  ReadOptions,
  RoleStatus,
  SupportedChainId,
  VerificationResult,
} from './ports'
export { SUPPORTED_CHAIN_IDS } from './ports'
export { gatewayKeys, type LogKeyFilters } from './queryKeys'
