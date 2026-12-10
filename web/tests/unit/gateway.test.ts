import {
  BaseError,
  ChainMismatchError,
  ContractFunctionRevertedError,
  encodeAbiParameters,
  encodeErrorResult,
  encodeEventTopics,
  HttpRequestError,
  InsufficientFundsError,
  TimeoutError,
  UserRejectedRequestError,
} from 'viem'
import { anvil, sepolia } from 'viem/chains'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { certificateRegistryAbi } from '@/lib/gateway/abi'
import { createPublicGateway, createWalletGateway } from '@/lib/gateway/client'
import { GatewayError, normalizeGatewayError, shouldRetryGatewayQuery } from '@/lib/gateway/errors'
import { fetchContractEventsChunked, splitBlockRange } from '@/lib/gateway/logs'
import type { Address, Bytes32, GatewayConfig, Hex } from '@/lib/gateway/ports'
import { gatewayKeys } from '@/lib/gateway/queryKeys'

const PROXY_ADDRESS = '0x1111111111111111111111111111111111111111' as Address
const OTHER_PROXY = '0x2222222222222222222222222222222222222222' as Address
const OWNER_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' as Address
const ISSUER_ADDRESS = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000' as Address
const SAMPLE_HASH = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' as Bytes32
const SAMPLE_TX_HASH = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' as Hex

function makeConfig(overrides: Partial<GatewayConfig> = {}): GatewayConfig {
  return {
    chainId: 31337,
    rpcUrl: 'http://127.0.0.1:8545',
    contractAddress: PROXY_ADDRESS,
    deployBlock: 0n,
    logChunkSize: 5000,
    ...overrides,
  }
}

describe('gatewayKeys (Query Key Factory)', () => {
  it('converts BigInt certificateId and block range values to string for JSON serialization', () => {
    const byIdKey = gatewayKeys.verifyById(11155111, PROXY_ADDRESS, 42n)
    const batchKey = gatewayKeys.batchVerifyByIds(31337, PROXY_ADDRESS, [1n, 2n, 999n])
    const logsKey = gatewayKeys.issuedLogs(31337, PROXY_ADDRESS, {
      connectedAddress: ISSUER_ADDRESS,
      issuer: ISSUER_ADDRESS,
      certificateId: 7n,
      fromBlock: 100n,
      toBlock: 5099n,
    })

    expect(() => JSON.stringify(byIdKey)).not.toThrow()
    expect(() => JSON.stringify(batchKey)).not.toThrow()
    expect(() => JSON.stringify(logsKey)).not.toThrow()

    expect(byIdKey).toEqual([
      'certiproof',
      11155111,
      PROXY_ADDRESS.toLowerCase(),
      'verify',
      'id',
      '42',
    ])
    expect(batchKey[5]).toEqual(['1', '2', '999'])
  })

  it('normalizes address and hash casing and isolates cache across chain, proxy, and wallet', () => {
    const keyUpper = gatewayKeys.verifyByHash(
      11155111,
      PROXY_ADDRESS.toUpperCase() as Address,
      SAMPLE_HASH.toUpperCase() as Bytes32,
    )
    const keyLower = gatewayKeys.verifyByHash(11155111, PROXY_ADDRESS, SAMPLE_HASH)
    expect(keyUpper).toEqual(keyLower)

    const anvilKey = gatewayKeys.verifyByHash(31337, PROXY_ADDRESS, SAMPLE_HASH)
    const otherProxyKey = gatewayKeys.verifyByHash(11155111, OTHER_PROXY, SAMPLE_HASH)
    expect(keyLower).not.toEqual(anvilKey)
    expect(keyLower).not.toEqual(otherProxyKey)

    const roleOwner = gatewayKeys.roleStatus(31337, PROXY_ADDRESS, OWNER_ADDRESS)
    const roleIssuer = gatewayKeys.roleStatus(31337, PROXY_ADDRESS, ISSUER_ADDRESS)
    expect(roleOwner).not.toEqual(roleIssuer)
    expect(roleOwner.slice(0, 4)).toEqual([
      'certiproof',
      31337,
      PROXY_ADDRESS.toLowerCase(),
      OWNER_ADDRESS.toLowerCase(),
    ])
  })
})

describe('errors.ts (Typed Gateway Error Mapper)', () => {
  it('maps EIP-1193 code 4001 and UserRejectedRequestError to USER_REJECTED (non-retryable)', () => {
    const fromViem = normalizeGatewayError(new UserRejectedRequestError(new Error('User denied')))
    const fromEip1193 = normalizeGatewayError({ code: 4001, message: 'User rejected the request.' })

    expect(fromViem).toBeInstanceOf(GatewayError)
    expect(fromViem.code).toBe('USER_REJECTED')
    expect(fromViem.isRetryable).toBe(false)
    expect(fromEip1193.code).toBe('USER_REJECTED')
    expect(shouldRetryGatewayQuery(0, fromViem)).toBe(false)
  })

  it('maps ChainMismatchError to WRONG_CHAIN and InsufficientFundsError to INSUFFICIENT_FUNDS', () => {
    const wrongChain = normalizeGatewayError(
      new ChainMismatchError({ chain: sepolia, currentChainId: anvil.id }),
    )
    const lowFunds = normalizeGatewayError(
      new InsufficientFundsError({
        cause: new BaseError('insufficient funds for gas * price + value'),
      }),
    )
    const rawLowFunds = normalizeGatewayError(
      new Error('insufficient funds for intrinsic transaction cost'),
    )

    expect(wrongChain.code).toBe('WRONG_CHAIN')
    expect(wrongChain.isRetryable).toBe(false)
    expect(lowFunds.code).toBe('INSUFFICIENT_FUNDS')
    expect(lowFunds.isRetryable).toBe(false)
    expect(rawLowFunds.code).toBe('INSUFFICIENT_FUNDS')
  })

  it('decodes CertificateRegistry custom revert errors into CONTRACT_REVERT with revertName', () => {
    const encoded = encodeErrorResult({
      abi: certificateRegistryAbi,
      errorName: 'DuplicateDocumentHash',
      args: [SAMPLE_HASH, 12n],
    })
    const reverted = new ContractFunctionRevertedError({
      abi: certificateRegistryAbi,
      data: encoded,
      functionName: 'issueCertificate',
    })

    const mapped = normalizeGatewayError(reverted)
    expect(mapped.code).toBe('CONTRACT_REVERT')
    expect(mapped.revertName).toBe('DuplicateDocumentHash')
    expect(mapped.isRetryable).toBe(false)
    expect(mapped.message).toMatch(/sudah terdaftar/i)
    expect(shouldRetryGatewayQuery(0, mapped)).toBe(false)
  })

  it('maps RPC HTTP/timeout errors to retryable RPC_NETWORK_ERROR and AbortError to ABORTED', () => {
    const rpcErr = normalizeGatewayError(
      new HttpRequestError({
        url: 'http://127.0.0.1:8545',
        status: 503,
        details: 'Service unavailable',
      }),
    )
    const timeoutErr = normalizeGatewayError(
      new TimeoutError({ url: 'http://127.0.0.1:8545', body: {} }),
    )
    const abortErr = normalizeGatewayError(new DOMException('Aborted', 'AbortError'))

    expect(rpcErr.code).toBe('RPC_NETWORK_ERROR')
    expect(rpcErr.isRetryable).toBe(true)
    expect(timeoutErr.code).toBe('RPC_NETWORK_ERROR')
    expect(shouldRetryGatewayQuery(0, rpcErr)).toBe(true)
    expect(shouldRetryGatewayQuery(2, rpcErr)).toBe(false)

    expect(abortErr.code).toBe('ABORTED')
    expect(abortErr.isRetryable).toBe(false)
    expect(shouldRetryGatewayQuery(0, abortErr)).toBe(false)
  })
})

describe('logs.ts (Chunked Block Range & Adaptive Fallback)', () => {
  it('splits block ranges evenly across 5,000–10,000 block chunks', () => {
    expect(splitBlockRange(0n, 11999n, 5000)).toEqual([
      { fromBlock: 0n, toBlock: 4999n },
      { fromBlock: 5000n, toBlock: 9999n },
      { fromBlock: 10000n, toBlock: 11999n },
    ])
    expect(splitBlockRange(100n, 20099n, 10000)).toEqual([
      { fromBlock: 100n, toBlock: 10099n },
      { fromBlock: 10100n, toBlock: 20099n },
    ])
    expect(splitBlockRange(500n, 400n, 5000)).toEqual([])
    expect(() => splitBlockRange(0n, 100n, 0)).toThrow(GatewayError)
  })

  it('fetches chunked events descending and half-splits when RPC rejects block range size', async () => {
    const calls: Array<{ fromBlock: bigint; toBlock: bigint }> = []
    const getContractEvents = vi.fn(
      async ({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) => {
        calls.push({ fromBlock, toBlock })
        if (toBlock - fromBlock + 1n > 2500n) {
          throw new Error('exceed maximum block range: max 2500 blocks')
        }
        if (fromBlock === 0n) {
          return [
            {
              eventName: 'IssuerGranted',
              blockNumber: 10n,
              logIndex: 0,
              transactionHash: SAMPLE_TX_HASH,
              args: { issuer: ISSUER_ADDRESS, grantedBy: OWNER_ADDRESS },
            },
          ]
        }
        if (fromBlock >= 2500n && toBlock <= 4999n) {
          return [
            {
              eventName: 'IssuerGranted',
              blockNumber: 3000n,
              logIndex: 1,
              transactionHash: SAMPLE_TX_HASH,
              args: { issuer: OTHER_PROXY, grantedBy: OWNER_ADDRESS },
            },
          ]
        }
        return []
      },
    )

    const mockClient = {
      getBlockNumber: vi.fn(async () => 4999n),
      getContractEvents,
    }

    const logs = await fetchContractEventsChunked({
      publicClient: mockClient as never,
      contractAddress: PROXY_ADDRESS,
      eventName: 'IssuerGranted',
      deployBlock: 0n,
      chunkSize: 5000,
    })

    // First attempt 0..4999 fails range limit, then splits into 0..2499 and 2500..4999
    expect(calls).toEqual([
      { fromBlock: 0n, toBlock: 4999n },
      { fromBlock: 0n, toBlock: 2499n },
      { fromBlock: 2500n, toBlock: 4999n },
    ])
    expect(logs.map((item) => item.blockNumber)).toEqual([3000n, 10n])
  })

  it('aborts chunked log scanning cleanly when AbortSignal is triggered', async () => {
    const controller = new AbortController()
    controller.abort()

    const mockClient = {
      getBlockNumber: vi.fn(async () => 10000n),
      getContractEvents: vi.fn(),
    }

    await expect(
      fetchContractEventsChunked({
        publicClient: mockClient as never,
        contractAddress: PROXY_ADDRESS,
        eventName: 'IssuerGranted',
        deployBlock: 0n,
        chunkSize: 5000,
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: 'GatewayError', code: 'ABORTED' })
    expect(mockClient.getContractEvents).not.toHaveBeenCalled()
  })
})

describe('config.ts (Eager Env Validation)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('parses valid local and Sepolia configs and enforces defaults/bounds', async () => {
    vi.stubEnv('VITE_CHAIN_ID', '31337')
    vi.stubEnv('VITE_RPC_URL', 'http://127.0.0.1:8545')
    vi.stubEnv('VITE_CONTRACT_ADDRESS', PROXY_ADDRESS)
    vi.stubEnv('VITE_DEPLOY_BLOCK', '0')
    const { parseGatewayConfig } = await import('@/lib/gateway/config')

    const parsed = parseGatewayConfig({
      VITE_CHAIN_ID: '11155111',
      VITE_RPC_URL: 'https://sepolia.example.org/rpc',
      VITE_CONTRACT_ADDRESS: PROXY_ADDRESS,
      VITE_DEPLOY_BLOCK: '7123456',
      VITE_EXPLORER_URL: 'https://sepolia.etherscan.io/',
      VITE_LOG_CHUNK_SIZE: '8000',
    })

    expect(parsed).toEqual({
      chainId: 11155111,
      rpcUrl: 'https://sepolia.example.org/rpc',
      contractAddress: PROXY_ADDRESS,
      deployBlock: 7123456n,
      explorerUrl: 'https://sepolia.etherscan.io',
      logChunkSize: 8000,
    })

    expect(() =>
      parseGatewayConfig({
        VITE_CHAIN_ID: '1',
        VITE_RPC_URL: 'http://127.0.0.1:8545',
        VITE_CONTRACT_ADDRESS: PROXY_ADDRESS,
        VITE_DEPLOY_BLOCK: '0',
      }),
    ).toThrow(GatewayError)

    expect(() =>
      parseGatewayConfig({
        VITE_CHAIN_ID: '31337',
        VITE_RPC_URL: 'http://127.0.0.1:8545',
        VITE_CONTRACT_ADDRESS: ZERO_ADDRESS,
        VITE_DEPLOY_BLOCK: '0',
      }),
    ).toThrow(GatewayError)
  })

  it('validates env lazily on first getter access and caches singletons', async () => {
    vi.stubEnv('VITE_CHAIN_ID', '')
    vi.stubEnv('VITE_RPC_URL', '')
    vi.stubEnv('VITE_CONTRACT_ADDRESS', '')
    vi.stubEnv('VITE_DEPLOY_BLOCK', '')

    const mod = await import('@/lib/gateway')
    mod.resetGatewayConfigCache()

    expect(() => mod.getGatewayConfig()).toThrowError(
      expect.objectContaining({
        name: 'GatewayError',
        code: 'CONFIG_INVALID',
      }),
    )

    vi.stubEnv('VITE_CHAIN_ID', '31337')
    vi.stubEnv('VITE_RPC_URL', 'http://127.0.0.1:8545')
    vi.stubEnv('VITE_CONTRACT_ADDRESS', PROXY_ADDRESS)
    vi.stubEnv('VITE_DEPLOY_BLOCK', '0')

    const config = mod.getGatewayConfig()
    const wagmi = mod.getWagmiConfig()
    expect(config.chainId).toBe(31337)
    expect(wagmi.chains[0]?.id).toBe(31337)
    expect(mod.getGatewayConfig()).toBe(config)
    expect(mod.getWagmiConfig()).toBe(wagmi)
  })
})

describe('client.ts (Public Read vs Wallet Write & Batching)', () => {
  it('reads verification without wallet and maps enum status + null on NOT_FOUND', async () => {
    const readContract = vi
      .fn()
      .mockResolvedValueOnce([
        0,
        {
          certificateId: 0n,
          documentHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
          issuer: ZERO_ADDRESS,
          issuedAt: 0n,
          revoked: false,
          expiresAt: 0n,
          revokedAt: 0n,
          issuerName: '',
          recipientName: '',
          courseTitle: '',
          revocationReason: '',
        },
      ])
      .mockResolvedValueOnce([
        1,
        {
          certificateId: 5n,
          documentHash: SAMPLE_HASH,
          issuer: ISSUER_ADDRESS,
          issuedAt: 1700000000n,
          revoked: false,
          expiresAt: 0n,
          revokedAt: 0n,
          issuerName: 'CertiProof Academy',
          recipientName: 'Budi Santoso',
          courseTitle: 'Solidity Security',
          revocationReason: '',
        },
      ])

    const gateway = createPublicGateway({
      publicClient: { readContract } as never,
      config: makeConfig({ chainId: 31337 }),
    })

    const notFound = await gateway.verifyByHash(SAMPLE_HASH)
    expect(notFound).toEqual({ status: 'NOT_FOUND', certificate: null })

    const valid = await gateway.verifyById(5n)
    expect(valid.status).toBe('VALID')
    expect(valid.certificate?.certificateId).toBe(5n)
    expect(valid.certificate?.issuedAt).toBe(1700000000)
  })

  it('batches verifyById via Multicall3 on Sepolia and Promise.all fallback on Anvil', async () => {
    const certTuple = (id: bigint) => [
      1,
      {
        certificateId: id,
        documentHash: SAMPLE_HASH,
        issuer: ISSUER_ADDRESS,
        issuedAt: 1700000000n,
        revoked: false,
        expiresAt: 0n,
        revokedAt: 0n,
        issuerName: 'Academy',
        recipientName: 'Alice',
        courseTitle: 'Course',
        revocationReason: '',
      },
    ]

    const sepoliaMulticall = vi.fn(async () => [certTuple(1n), certTuple(2n)])
    const sepoliaRead = vi.fn()
    const sepoliaGateway = createPublicGateway({
      publicClient: { multicall: sepoliaMulticall, readContract: sepoliaRead } as never,
      config: makeConfig({ chainId: 11155111 }),
    })

    const sepoliaResults = await sepoliaGateway.batchVerifyByIds([1n, 2n])
    expect(sepoliaMulticall).toHaveBeenCalledTimes(1)
    expect(sepoliaRead).not.toHaveBeenCalled()
    expect(sepoliaResults.map((r) => r.certificate?.certificateId)).toEqual([1n, 2n])

    const anvilMulticall = vi.fn()
    const anvilRead = vi
      .fn()
      .mockResolvedValueOnce(certTuple(10n))
      .mockResolvedValueOnce(certTuple(11n))
    const anvilGateway = createPublicGateway({
      publicClient: { multicall: anvilMulticall, readContract: anvilRead } as never,
      config: makeConfig({ chainId: 31337 }),
    })

    const anvilResults = await anvilGateway.batchVerifyByIds([10n, 11n])
    expect(anvilMulticall).not.toHaveBeenCalled()
    expect(anvilRead).toHaveBeenCalledTimes(2)
    expect(anvilResults.map((r) => r.certificate?.certificateId)).toEqual([10n, 11n])
  })

  it('enforces wallet connection, target chain, and duplicate hash pre-check before signing', async () => {
    const writeContract = vi.fn()
    const simulateContract = vi.fn()
    const waitForTransactionReceipt = vi.fn()

    const disconnectedWallet = createWalletGateway({
      publicClient: {} as never,
      getWalletClient: async () => null,
      config: makeConfig(),
    })

    await expect(disconnectedWallet.revokeCertificate(1n, 'Invalid')).rejects.toMatchObject({
      code: 'WALLET_NOT_CONNECTED',
    })

    const wrongChainWallet = createWalletGateway({
      publicClient: {} as never,
      getWalletClient: async () => ({ chain: { id: 11155111 }, writeContract }) as never,
      config: makeConfig({ chainId: 31337 }),
    })

    await expect(wrongChainWallet.revokeCertificate(1n, 'Invalid')).rejects.toMatchObject({
      code: 'WRONG_CHAIN',
    })

    const duplicateRead = vi.fn(async () => [
      1,
      {
        certificateId: 99n,
        documentHash: SAMPLE_HASH,
        issuer: ISSUER_ADDRESS,
        issuedAt: 1700000000n,
        revoked: false,
        expiresAt: 0n,
        revokedAt: 0n,
        issuerName: 'Academy',
        recipientName: 'Alice',
        courseTitle: 'Course',
        revocationReason: '',
      },
    ])

    const duplicateGuardWallet = createWalletGateway({
      publicClient: {
        readContract: duplicateRead,
        simulateContract,
        waitForTransactionReceipt,
      } as never,
      getWalletClient: async () =>
        ({
          chain: { id: 31337 },
          account: { address: ISSUER_ADDRESS },
          writeContract,
        }) as never,
      config: makeConfig({ chainId: 31337 }),
    })

    await expect(
      duplicateGuardWallet.issueCertificate({
        documentHash: SAMPLE_HASH,
        recipientName: 'Bob',
        courseTitle: 'Web3',
        issuerName: 'Academy',
        expiresAt: 0,
      }),
    ).rejects.toMatchObject({
      code: 'CONTRACT_REVERT',
      revertName: 'DuplicateDocumentHash',
    })
    expect(simulateContract).not.toHaveBeenCalled()
    expect(writeContract).not.toHaveBeenCalled()
  })

  it('issues certificate after NOT_FOUND pre-check and extracts certificateId from receipt log', async () => {
    const topics = encodeEventTopics({
      abi: certificateRegistryAbi,
      eventName: 'CertificateIssued',
      args: {
        certificateId: 15n,
        documentHash: SAMPLE_HASH,
        issuer: ISSUER_ADDRESS,
      },
    })
    const logData = encodeAbiParameters(
      [
        { type: 'string' },
        { type: 'string' },
        { type: 'string' },
        { type: 'uint64' },
        { type: 'uint64' },
      ],
      ['Siti Aminah', 'Smart Contract Audit', 'CertiProof Lab', 1700000100n, 0n],
    )

    const publicClient = {
      readContract: vi.fn(async () => [
        0,
        {
          certificateId: 0n,
          documentHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
          issuer: ZERO_ADDRESS,
          issuedAt: 0n,
          revoked: false,
          expiresAt: 0n,
          revokedAt: 0n,
          issuerName: '',
          recipientName: '',
          courseTitle: '',
          revocationReason: '',
        },
      ]),
      simulateContract: vi.fn(async ({ functionName, args }) => ({
        request: { address: PROXY_ADDRESS, abi: certificateRegistryAbi, functionName, args },
      })),
      waitForTransactionReceipt: vi.fn(async () => ({
        transactionHash: SAMPLE_TX_HASH,
        blockNumber: 123n,
        logs: [
          {
            address: PROXY_ADDRESS,
            topics,
            data: logData,
            blockNumber: 123n,
            logIndex: 0,
            transactionHash: SAMPLE_TX_HASH,
          },
        ],
      })),
    }

    const walletClient = {
      chain: { id: 31337 },
      account: { address: ISSUER_ADDRESS },
      writeContract: vi.fn(async () => SAMPLE_TX_HASH),
    }

    const walletGateway = createWalletGateway({
      publicClient: publicClient as never,
      getWalletClient: async () => walletClient as never,
      config: makeConfig({ chainId: 31337 }),
    })

    const result = await walletGateway.issueCertificate({
      documentHash: SAMPLE_HASH,
      recipientName: 'Siti Aminah',
      courseTitle: 'Smart Contract Audit',
      issuerName: 'CertiProof Lab',
      expiresAt: 0,
    })

    expect(result.txHash).toBe(SAMPLE_TX_HASH)
    expect(result.blockNumber).toBe(123n)
    expect(result.certificateId).toBe(15n)
    expect(walletClient.writeContract).toHaveBeenCalledTimes(1)
  })
})
