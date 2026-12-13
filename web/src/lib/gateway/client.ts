import {
  type Chain,
  createPublicClient,
  http,
  type PublicClient,
  parseEventLogs,
  type WalletClient,
  zeroAddress,
} from 'viem'
import { anvil, sepolia } from 'viem/chains'
import { certificateRegistryAbi } from './abi'
import { assertNotAborted, GatewayError, normalizeGatewayError } from './errors'
import {
  fetchContractEventsChunked,
  mapCertificateIssuedLogs,
  mapCertificateRevokedLogs,
  mapContractUpgradedLogs,
  mapIssuerGrantedLogs,
  mapIssuerRevokedLogs,
  mergeIssuerRoleEvents,
} from './logs'
import type {
  Address,
  Bytes32,
  CertificateRecord,
  CertificateStatus,
  GatewayConfig,
  IssueCertificateInput,
  IssueCertificateOptions,
  IssueCertificateResult,
  LogRangeParams,
  PublicGatewayPort,
  ReadOptions,
  RoleStatus,
  SupportedChainId,
  TxExecutionResult,
  VerificationResult,
  WalletGatewayPort,
} from './ports'

const STATUS_BY_INDEX: readonly CertificateStatus[] = ['NOT_FOUND', 'VALID', 'REVOKED', 'EXPIRED']

const SEPOLIA_CHAIN_ID: SupportedChainId = 11155111

interface RawCertificateTuple {
  readonly certificateId: bigint
  readonly documentHash: Bytes32
  readonly issuer: Address
  readonly issuedAt: bigint | number
  readonly revoked: boolean
  readonly expiresAt: bigint | number
  readonly revokedAt: bigint | number
  readonly issuerName: string
  readonly recipientName: string
  readonly courseTitle: string
  readonly revocationReason: string
}

type RawVerificationOutput = readonly [number, RawCertificateTuple]

export interface PublicGatewayDeps {
  readonly publicClient: PublicClient
  readonly config: GatewayConfig
}

export interface WalletGatewayDeps {
  readonly publicClient: PublicClient
  readonly getWalletClient: () => Promise<WalletClient | null>
  readonly config: GatewayConfig
}

/** Resolves the Viem chain definition for a supported CertiProof chain ID. */
export function resolveViemChain(chainId: SupportedChainId): Chain {
  return chainId === SEPOLIA_CHAIN_ID ? sepolia : anvil
}

/** Creates an HTTP-backed Viem `PublicClient` isolated from Wallet state. */
export function createGatewayPublicClient(config: GatewayConfig): PublicClient {
  return createPublicClient({
    chain: resolveViemChain(config.chainId),
    transport: http(config.rpcUrl),
  })
}

function mapCertificateTuple(raw: RawCertificateTuple): CertificateRecord {
  return {
    certificateId: raw.certificateId,
    documentHash: raw.documentHash,
    issuer: raw.issuer,
    issuedAt: Number(raw.issuedAt),
    revoked: raw.revoked,
    expiresAt: Number(raw.expiresAt),
    revokedAt: Number(raw.revokedAt),
    issuerName: raw.issuerName,
    recipientName: raw.recipientName,
    courseTitle: raw.courseTitle,
    revocationReason: raw.revocationReason,
  }
}

function mapVerificationResult(output: RawVerificationOutput): VerificationResult {
  const [statusCode, rawCert] = output
  const status = STATUS_BY_INDEX[statusCode] ?? 'NOT_FOUND'
  if (status === 'NOT_FOUND' || rawCert.certificateId === 0n) {
    return { status: 'NOT_FOUND', certificate: null }
  }
  return {
    status,
    certificate: mapCertificateTuple(rawCert),
  }
}

function isSameAddress(a: Address, b: Address): boolean {
  return a.toLowerCase() === b.toLowerCase()
}

/**
 * Creates the read-only Blockchain Gateway adapter (zero Wallet dependency).
 */
export function createPublicGateway({
  publicClient,
  config,
}: PublicGatewayDeps): PublicGatewayPort {
  const readVerify = async (
    functionName: 'verifyByHash' | 'verifyById',
    arg: Bytes32 | bigint,
    options?: ReadOptions,
  ): Promise<VerificationResult> => {
    assertNotAborted(options?.signal)
    try {
      const raw = (await publicClient.readContract({
        address: config.contractAddress,
        abi: certificateRegistryAbi,
        functionName,
        args: [arg as never],
      })) as unknown as RawVerificationOutput
      assertNotAborted(options?.signal)
      return mapVerificationResult(raw)
    } catch (error) {
      throw normalizeGatewayError(error)
    }
  }

  const queryEvents = <
    TEventName extends
      | 'CertificateIssued'
      | 'CertificateRevoked'
      | 'IssuerGranted'
      | 'IssuerRevoked'
      | 'Upgraded',
  >(
    eventName: TEventName,
    params?: LogRangeParams,
    args?: Record<string, unknown>,
  ) =>
    fetchContractEventsChunked({
      publicClient,
      contractAddress: config.contractAddress,
      eventName,
      args,
      deployBlock: config.deployBlock,
      fromBlock: params?.fromBlock,
      toBlock: params?.toBlock,
      chunkSize: config.logChunkSize,
      signal: params?.signal,
    })

  return {
    verifyByHash(documentHash, options) {
      return readVerify('verifyByHash', documentHash, options)
    },

    verifyById(certificateId, options) {
      return readVerify('verifyById', certificateId, options)
    },

    async batchVerifyByIds(certificateIds, options) {
      if (certificateIds.length === 0) {
        return []
      }
      assertNotAborted(options?.signal)

      try {
        if (config.chainId === SEPOLIA_CHAIN_ID) {
          const results = await publicClient.multicall({
            contracts: certificateIds.map((id) => ({
              address: config.contractAddress,
              abi: certificateRegistryAbi,
              functionName: 'verifyById' as const,
              args: [id] as const,
            })),
            allowFailure: false,
          })
          assertNotAborted(options?.signal)
          return results.map((item) =>
            mapVerificationResult(item as unknown as RawVerificationOutput),
          )
        }

        // Local Anvil does not deploy Multicall3 by default; run parallel reads instead.
        return await Promise.all(certificateIds.map((id) => readVerify('verifyById', id, options)))
      } catch (error) {
        throw normalizeGatewayError(error)
      }
    },

    async getRoleStatus(account, options): Promise<RoleStatus> {
      assertNotAborted(options?.signal)

      try {
        let owner: Address
        let pendingOwnerRaw: Address
        let issuerFlag: boolean

        if (config.chainId === SEPOLIA_CHAIN_ID) {
          const [ownerRes, pendingRes, issuerRes] = await publicClient.multicall({
            contracts: [
              {
                address: config.contractAddress,
                abi: certificateRegistryAbi,
                functionName: 'owner',
              },
              {
                address: config.contractAddress,
                abi: certificateRegistryAbi,
                functionName: 'pendingOwner',
              },
              {
                address: config.contractAddress,
                abi: certificateRegistryAbi,
                functionName: 'isIssuer',
                args: [account],
              },
            ],
            allowFailure: false,
          })
          owner = ownerRes as Address
          pendingOwnerRaw = pendingRes as Address
          issuerFlag = Boolean(issuerRes)
        } else {
          const [ownerRes, pendingRes, issuerRes] = await Promise.all([
            publicClient.readContract({
              address: config.contractAddress,
              abi: certificateRegistryAbi,
              functionName: 'owner',
            }),
            publicClient.readContract({
              address: config.contractAddress,
              abi: certificateRegistryAbi,
              functionName: 'pendingOwner',
            }),
            publicClient.readContract({
              address: config.contractAddress,
              abi: certificateRegistryAbi,
              functionName: 'isIssuer',
              args: [account],
            }),
          ])
          owner = ownerRes as Address
          pendingOwnerRaw = pendingRes as Address
          issuerFlag = Boolean(issuerRes)
        }

        assertNotAborted(options?.signal)

        const pendingOwner = isSameAddress(pendingOwnerRaw, zeroAddress) ? null : pendingOwnerRaw

        return {
          address: account,
          owner,
          pendingOwner,
          isOwner: isSameAddress(account, owner),
          isPendingOwner: pendingOwner !== null && isSameAddress(account, pendingOwner),
          isIssuer: issuerFlag,
        }
      } catch (error) {
        throw normalizeGatewayError(error)
      }
    },

    async getTotalCertificates(options) {
      assertNotAborted(options?.signal)
      try {
        const total = await publicClient.readContract({
          address: config.contractAddress,
          abi: certificateRegistryAbi,
          functionName: 'totalCertificates',
        })
        assertNotAborted(options?.signal)
        return total as bigint
      } catch (error) {
        throw normalizeGatewayError(error)
      }
    },

    async getBlockNumber(options) {
      assertNotAborted(options?.signal)
      try {
        const blockNumber = await publicClient.getBlockNumber()
        assertNotAborted(options?.signal)
        return blockNumber
      } catch (error) {
        throw normalizeGatewayError(error)
      }
    },

    async getCertificateIssuedLogs(params) {
      const args: Record<string, unknown> = {}
      if (params?.issuer) args.issuer = params.issuer
      if (params?.certificateId !== undefined) args.certificateId = params.certificateId

      const logs = await queryEvents(
        'CertificateIssued',
        params,
        Object.keys(args).length > 0 ? args : undefined,
      )
      return mapCertificateIssuedLogs(logs)
    },

    async getCertificateRevokedLogs(params) {
      const args =
        params?.certificateId !== undefined ? { certificateId: params.certificateId } : undefined

      const logs = await queryEvents('CertificateRevoked', params, args)
      return mapCertificateRevokedLogs(logs)
    },

    async getIssuerRoleLogs(params) {
      const args = params?.issuer ? { issuer: params.issuer } : undefined
      const [grantedRaw, revokedRaw] = await Promise.all([
        queryEvents('IssuerGranted', params, args),
        queryEvents('IssuerRevoked', params, args),
      ])

      return mergeIssuerRoleEvents(
        mapIssuerGrantedLogs(grantedRaw),
        mapIssuerRevokedLogs(revokedRaw),
      )
    },

    async getUpgradedLogs(params?: LogRangeParams) {
      const logs = await queryEvents('Upgraded', params)
      return mapContractUpgradedLogs(logs)
    },
  }
}

/**
 * Creates the Wallet-backed write Gateway adapter enforcing connected account & chain checks.
 */
export function createWalletGateway({
  publicClient,
  getWalletClient,
  config,
}: WalletGatewayDeps): WalletGatewayPort {
  const publicGateway = createPublicGateway({ publicClient, config })

  const requireWalletClient = async (): Promise<WalletClient> => {
    let walletClient: WalletClient | null
    try {
      walletClient = await getWalletClient()
    } catch (error) {
      throw normalizeGatewayError(error)
    }

    if (!walletClient) {
      throw new GatewayError(
        'WALLET_NOT_CONNECTED',
        'Hubungkan Wallet terlebih dahulu untuk menandatangani transaksi.',
      )
    }

    const activeChainId = walletClient.chain?.id
    if (activeChainId !== undefined && activeChainId !== config.chainId) {
      throw new GatewayError(
        'WRONG_CHAIN',
        `Wallet berada di jaringan ${activeChainId}, sedangkan aplikasi menargetkan jaringan ${config.chainId}.`,
      )
    }

    if (!walletClient.account) {
      throw new GatewayError(
        'WALLET_NOT_CONNECTED',
        'Akun Wallet aktif tidak ditemukan. Pastikan Wallet Anda tidak terkunci.',
      )
    }

    return walletClient
  }

  const executeWrite = async (
    functionName:
      | 'issueCertificate'
      | 'revokeCertificate'
      | 'grantIssuer'
      | 'revokeIssuer'
      | 'transferOwnership'
      | 'acceptOwnership',
    args: readonly unknown[],
    prevalidatedWallet?: WalletClient,
    onSubmitted?: () => void,
  ) => {
    const walletClient = prevalidatedWallet ?? (await requireWalletClient())

    try {
      const { request } = await publicClient.simulateContract({
        address: config.contractAddress,
        abi: certificateRegistryAbi,
        functionName,
        args: args as never,
        account: walletClient.account,
      })

      const txHash = await walletClient.writeContract(request)
      onSubmitted?.()
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })
      return { txHash, receipt }
    } catch (error) {
      throw normalizeGatewayError(error)
    }
  }

  return {
    async issueCertificate(
      input: IssueCertificateInput,
      options?: IssueCertificateOptions,
    ): Promise<IssueCertificateResult> {
      // Fail-fast on duplicate hash before prompting wallet signature.
      const walletClient = await requireWalletClient()
      options?.onProgress?.('precheck')
      const existing = await publicGateway.verifyByHash(input.documentHash)
      if (existing.status !== 'NOT_FOUND' && existing.certificate) {
        throw new GatewayError(
          'CONTRACT_REVERT',
          `Hash dokumen ini sudah terdaftar pada sertifikat #${existing.certificate.certificateId.toString()}.`,
          {
            revertName: 'DuplicateDocumentHash',
            revertArgs: [input.documentHash, existing.certificate.certificateId],
            isRetryable: false,
          },
        )
      }

      options?.onProgress?.('wallet')
      const { txHash, receipt } = await executeWrite(
        'issueCertificate',
        [
          input.documentHash,
          input.recipientName,
          input.courseTitle,
          input.issuerName,
          BigInt(input.expiresAt),
        ],
        walletClient,
        () => options?.onProgress?.('confirm'),
      )

      const issuedLogs = parseEventLogs({
        abi: certificateRegistryAbi,
        eventName: 'CertificateIssued',
        logs: receipt.logs,
        strict: false,
      })

      const firstIssued = issuedLogs[0]
      const certificateId =
        firstIssued && 'certificateId' in firstIssued.args
          ? (firstIssued.args.certificateId as bigint)
          : null

      return {
        certificateId,
        txHash,
        blockNumber: receipt.blockNumber,
      }
    },

    async revokeCertificate(certificateId, reason): Promise<TxExecutionResult> {
      const { txHash, receipt } = await executeWrite('revokeCertificate', [certificateId, reason])
      return { txHash, blockNumber: receipt.blockNumber }
    },

    async grantIssuer(issuer): Promise<TxExecutionResult> {
      const { txHash, receipt } = await executeWrite('grantIssuer', [issuer])
      return { txHash, blockNumber: receipt.blockNumber }
    },

    async revokeIssuer(issuer): Promise<TxExecutionResult> {
      const { txHash, receipt } = await executeWrite('revokeIssuer', [issuer])
      return { txHash, blockNumber: receipt.blockNumber }
    },

    async transferOwnership(newOwner): Promise<TxExecutionResult> {
      const { txHash, receipt } = await executeWrite('transferOwnership', [newOwner])
      return { txHash, blockNumber: receipt.blockNumber }
    },

    async acceptOwnership(): Promise<TxExecutionResult> {
      const { txHash, receipt } = await executeWrite('acceptOwnership', [])
      return { txHash, blockNumber: receipt.blockNumber }
    },
  }
}
