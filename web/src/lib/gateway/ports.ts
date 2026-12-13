export type Hex = `0x${string}`
export type Address = `0x${string}`
export type Bytes32 = `0x${string}`

export type SupportedChainId = 31337 | 11155111

export const SUPPORTED_CHAIN_IDS: readonly SupportedChainId[] = [31337, 11155111]

/** Dynamic verification status evaluated by `CertificateRegistry`. */
export type CertificateStatus = 'NOT_FOUND' | 'VALID' | 'REVOKED' | 'EXPIRED'

/** On-chain certificate record normalized for application consumption. */
export interface CertificateRecord {
  readonly certificateId: bigint
  readonly documentHash: Bytes32
  readonly issuer: Address
  readonly issuedAt: number
  readonly revoked: boolean
  readonly expiresAt: number
  readonly revokedAt: number
  readonly issuerName: string
  readonly recipientName: string
  readonly courseTitle: string
  readonly revocationReason: string
}

/** Result returned by `verifyByHash` and `verifyById`. */
export interface VerificationResult {
  readonly status: CertificateStatus
  readonly certificate: CertificateRecord | null
}

/** On-chain authorization state for a connected wallet address. */
export interface RoleStatus {
  readonly address: Address
  readonly owner: Address
  readonly pendingOwner: Address | null
  readonly isOwner: boolean
  readonly isPendingOwner: boolean
  readonly isIssuer: boolean
}

/** Input payload required to issue a new certificate on-chain. */
export interface IssueCertificateInput {
  readonly documentHash: Bytes32
  readonly recipientName: string
  readonly courseTitle: string
  readonly issuerName: string
  readonly expiresAt: number
}

/** Confirmed receipt details from a certificate issuance transaction. */
export interface IssueCertificateResult {
  readonly certificateId: bigint | null
  readonly txHash: Hex
  readonly blockNumber: bigint
}

/** Confirmed receipt details for administrative or revocation transactions. */
export interface TxExecutionResult {
  readonly txHash: Hex
  readonly blockNumber: bigint
}

interface BaseEventLog {
  readonly blockNumber: bigint
  readonly logIndex: number
  readonly txHash: Hex
}

export interface IssuerGrantedEvent extends BaseEventLog {
  readonly issuer: Address
  readonly grantedBy: Address
}

export interface IssuerRevokedEvent extends BaseEventLog {
  readonly issuer: Address
  readonly revokedBy: Address
}

export type IssuerRoleEvent =
  | ({ readonly type: 'granted' } & IssuerGrantedEvent)
  | ({ readonly type: 'revoked' } & IssuerRevokedEvent)

export interface CertificateIssuedEvent extends BaseEventLog {
  readonly certificateId: bigint
  readonly documentHash: Bytes32
  readonly issuer: Address
  readonly recipientName: string
  readonly courseTitle: string
  readonly issuerName: string
  readonly issuedAt: number
  readonly expiresAt: number
}

export interface CertificateRevokedEvent extends BaseEventLog {
  readonly certificateId: bigint
  readonly revokedBy: Address
  readonly revokedAt: number
  readonly reason: string
}

export interface ContractUpgradedEvent extends BaseEventLog {
  readonly implementation: Address
}

/** Validated runtime configuration for the blockchain gateway. */
export interface GatewayConfig {
  readonly chainId: SupportedChainId
  readonly rpcUrl: string
  readonly contractAddress: Address
  readonly deployBlock: bigint
  readonly explorerUrl?: string
  readonly logChunkSize: number
}

export interface ReadOptions {
  readonly signal?: AbortSignal
}

export interface LogRangeParams extends ReadOptions {
  readonly fromBlock?: bigint
  readonly toBlock?: bigint
}

/** Public read-only contract and event log gateway (zero wallet dependency). */
export interface PublicGatewayPort {
  verifyByHash(documentHash: Bytes32, options?: ReadOptions): Promise<VerificationResult>
  verifyById(certificateId: bigint, options?: ReadOptions): Promise<VerificationResult>
  batchVerifyByIds(
    certificateIds: readonly bigint[],
    options?: ReadOptions,
  ): Promise<readonly VerificationResult[]>
  getRoleStatus(account: Address, options?: ReadOptions): Promise<RoleStatus>
  getTotalCertificates(options?: ReadOptions): Promise<bigint>
  getBlockNumber?(options?: ReadOptions): Promise<bigint>
  getCertificateIssuedLogs(
    params?: LogRangeParams & { readonly issuer?: Address; readonly certificateId?: bigint },
  ): Promise<readonly CertificateIssuedEvent[]>
  getCertificateRevokedLogs(
    params?: LogRangeParams & { readonly certificateId?: bigint },
  ): Promise<readonly CertificateRevokedEvent[]>
  getIssuerRoleLogs(
    params?: LogRangeParams & { readonly issuer?: Address },
  ): Promise<readonly IssuerRoleEvent[]>
  getUpgradedLogs(params?: LogRangeParams): Promise<readonly ContractUpgradedEvent[]>
}

/** Stage reported during `issueCertificate` execution for live stepper feedback. */
export type IssueCertificateStage = 'precheck' | 'wallet' | 'confirm'

export interface IssueCertificateOptions {
  readonly onProgress?: (stage: IssueCertificateStage) => void
}

/** Wallet-backed write gateway for authenticated on-chain transactions. */
export interface WalletGatewayPort {
  issueCertificate(
    input: IssueCertificateInput,
    options?: IssueCertificateOptions,
  ): Promise<IssueCertificateResult>
  revokeCertificate(certificateId: bigint, reason: string): Promise<TxExecutionResult>
  grantIssuer(issuer: Address): Promise<TxExecutionResult>
  revokeIssuer(issuer: Address): Promise<TxExecutionResult>
  transferOwnership(newOwner: Address): Promise<TxExecutionResult>
  acceptOwnership(): Promise<TxExecutionResult>
}
