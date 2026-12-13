import { queryOptions, skipToken, useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  type Address,
  type GatewayConfig,
  gatewayKeys,
  getGatewayConfig,
  getPublicGateway,
  type Hex,
  normalizeGatewayError,
  type PublicGatewayPort,
  type SupportedChainId,
  shouldRetryGatewayQuery,
  type VerificationResult,
} from '@/lib/gateway/public'
import {
  type DocumentHashResult,
  HasherError,
  type HexBytes32,
  hashCertificateFile,
} from '@/lib/hasher'

export const VERIFY_STALE_TIME_MS = 30_000
export const VERIFY_LOGS_STALE_TIME_MS = 120_000

const FALLBACK_CHAIN_ID: SupportedChainId = 11155111
const FALLBACK_PROXY_ADDRESS: Address = '0x0000000000000000000000000000000000000000'
const FALLBACK_ZERO_HASH: HexBytes32 =
  '0x0000000000000000000000000000000000000000000000000000000000000000'

export type VerifyMode = 'file' | 'id'
export type VerifyPhase = 'idle' | 'hashing-local' | 'rpc-loading' | 'success' | 'error'
export type TxProofLookupState = 'idle' | 'loading' | 'loaded' | 'error'

export type VerifyGatewayConfig = Pick<GatewayConfig, 'chainId' | 'contractAddress' | 'explorerUrl'>

export interface VerifyGatewayDeps {
  readonly gateway?: PublicGatewayPort
  readonly config?: VerifyGatewayConfig
}

export interface VerifyErrorState {
  readonly code: string
  readonly message: string
  readonly source: 'hasher' | 'gateway' | 'config' | 'validation'
  readonly isRetryable: boolean
}

export interface CertificateTxProof {
  readonly issuedTxHash: Hex | null
  readonly issuedBlockNumber: bigint | null
  readonly revokedTxHash: Hex | null
  readonly revokedBlockNumber: bigint | null
}

export type ParsedCertificateIdResult =
  | { readonly ok: true; readonly certificateId: bigint }
  | { readonly ok: false; readonly message: string }

export interface TxProofControls {
  readonly state: TxProofLookupState
  readonly proof: CertificateTxProof | null
  readonly error: string | null
  readonly lookup: () => void
}

export interface FileVerificationState {
  readonly phase: VerifyPhase
  readonly selectedFile: {
    readonly fileName: string
    readonly fileSize: number
  } | null
  readonly hashResult: DocumentHashResult | null
  readonly result: VerificationResult | null
  readonly error: VerifyErrorState | null
  readonly txProof: TxProofControls
  readonly verifyFile: (file: File) => Promise<void>
  readonly retry: () => void
  readonly reset: () => void
}

export interface IdVerificationState {
  readonly phase: VerifyPhase
  readonly inputValue: string
  readonly submittedId: bigint | null
  readonly validationError: string | null
  readonly result: VerificationResult | null
  readonly error: VerifyErrorState | null
  readonly txProof: TxProofControls
  readonly setInputValue: (value: string) => void
  readonly submit: (rawOverride?: string) => void
  readonly retry: () => void
  readonly reset: () => void
}

export interface UseVerifyCertificateOptions extends VerifyGatewayDeps {
  readonly initialCertificateId?: string | bigint | null
  readonly initialTab?: VerifyMode
  readonly onTabChange?: (tab: VerifyMode) => void
  readonly onIdSubmit?: (certificateId: bigint) => void
  readonly onIdReset?: () => void
}

export interface UseVerifyCertificateResult {
  readonly activeTab: VerifyMode
  readonly setActiveTab: (tab: VerifyMode) => void
  readonly config: VerifyGatewayConfig | null
  readonly configError: VerifyErrorState | null
  readonly file: FileVerificationState
  readonly id: IdVerificationState
}

/**
 * Parses and validates a Certificate ID from numeric text, `#123`, or a `/verify?id=123` URL.
 */
export function parseCertificateIdInput(raw: string): ParsedCertificateIdResult {
  const trimmed = raw.trim()
  if (!trimmed) {
    return {
      ok: false,
      message: 'Masukkan Certificate ID terlebih dahulu (contoh: 1).',
    }
  }

  let candidate = trimmed
  if (candidate.includes('?id=') || candidate.includes('&id=') || /^https?:\/\//i.test(candidate)) {
    try {
      const parsedUrl = new URL(candidate, 'http://localhost')
      const idParam = parsedUrl.searchParams.get('id')
      if (idParam !== null) {
        candidate = idParam.trim()
      }
    } catch {
      // Keep original string for standard numeric validation below.
    }
  }

  if (candidate.startsWith('#')) {
    candidate = candidate.slice(1).trim()
  }

  if (!/^\d+$/.test(candidate)) {
    return {
      ok: false,
      message: 'Certificate ID harus berupa angka bulat positif (contoh: 1).',
    }
  }

  const certificateId = BigInt(candidate)
  if (certificateId < 1n) {
    return {
      ok: false,
      message: 'Certificate ID harus bernilai minimal 1.',
    }
  }

  return { ok: true, certificateId }
}

/** TanStack Query options for wallet-free verification by SHA-256 document hash. */
export function verifyByHashQueryOptions({
  documentHash,
  gateway,
  config,
}: {
  readonly documentHash: HexBytes32
  readonly gateway: PublicGatewayPort
  readonly config: VerifyGatewayConfig
}) {
  return queryOptions({
    queryKey: gatewayKeys.verifyByHash(config.chainId, config.contractAddress, documentHash),
    queryFn: ({ signal }) => gateway.verifyByHash(documentHash, { signal }),
    staleTime: VERIFY_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
  })
}

/** TanStack Query options for wallet-free verification by numeric Certificate ID. */
export function verifyByIdQueryOptions({
  certificateId,
  gateway,
  config,
}: {
  readonly certificateId: bigint
  readonly gateway: PublicGatewayPort
  readonly config: VerifyGatewayConfig
}) {
  return queryOptions({
    queryKey: gatewayKeys.verifyById(config.chainId, config.contractAddress, certificateId),
    queryFn: ({ signal }) => gateway.verifyById(certificateId, { signal }),
    staleTime: VERIFY_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
  })
}

/** TanStack Query options for optional on-demand TX hash & block number lookup via chunked `getLogs`. */
export function certificateTxProofQueryOptions({
  certificateId,
  revoked,
  gateway,
  config,
}: {
  readonly certificateId: bigint
  readonly revoked: boolean
  readonly gateway: PublicGatewayPort
  readonly config: VerifyGatewayConfig
}) {
  return queryOptions({
    queryKey: [
      ...gatewayKeys.issuedLogs(config.chainId, config.contractAddress, { certificateId }),
      revoked ? 'with-revoked' : 'issued-only',
    ] as const,
    queryFn: async ({ signal }): Promise<CertificateTxProof> => {
      const [issuedLogs, revokedLogs] = await Promise.all([
        gateway.getCertificateIssuedLogs({ certificateId, signal }),
        revoked
          ? gateway.getCertificateRevokedLogs({ certificateId, signal })
          : Promise.resolve([]),
      ])

      const issued = issuedLogs[0]
      const latestRevoked = revokedLogs[revokedLogs.length - 1]

      return {
        issuedTxHash: issued?.txHash ?? null,
        issuedBlockNumber: issued?.blockNumber ?? null,
        revokedTxHash: latestRevoked?.txHash ?? null,
        revokedBlockNumber: latestRevoked?.blockNumber ?? null,
      }
    },
    staleTime: VERIFY_LOGS_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
  })
}

function toGatewayErrorState(
  error: unknown,
  fallbackSource: 'gateway' | 'config',
): VerifyErrorState {
  const normalized = normalizeGatewayError(error)
  return {
    code: normalized.code,
    message: normalized.message,
    source: normalized.code === 'CONFIG_INVALID' ? 'config' : fallbackSource,
    isRetryable: normalized.isRetryable,
  }
}

function resolveRuntime({ gateway, config }: VerifyGatewayDeps): {
  readonly gateway: PublicGatewayPort | null
  readonly config: VerifyGatewayConfig | null
  readonly configError: VerifyErrorState | null
} {
  try {
    const resolvedConfig = config ?? getGatewayConfig()
    const resolvedGateway = gateway ?? getPublicGateway()
    return {
      gateway: resolvedGateway,
      config: resolvedConfig,
      configError: null,
    }
  } catch (error) {
    return {
      gateway: null,
      config: null,
      configError: toGatewayErrorState(error, 'config'),
    }
  }
}

function normalizeInitialIdText(value?: string | bigint | null): string {
  if (value === undefined || value === null) return ''
  return typeof value === 'bigint' ? value.toString() : value.trim()
}

function useCertificateTxProof({
  certificateId,
  revoked,
  gateway,
  config,
}: {
  readonly certificateId: bigint | null
  readonly revoked: boolean
  readonly gateway: PublicGatewayPort | null
  readonly config: VerifyGatewayConfig | null
}): TxProofControls {
  const [requestedForId, setRequestedForId] = useState<bigint | null>(null)
  const isRequested = certificateId !== null && requestedForId === certificateId

  const query = useQuery(
    gateway && config && certificateId !== null && isRequested
      ? certificateTxProofQueryOptions({ certificateId, revoked, gateway, config })
      : {
          queryKey: [
            ...gatewayKeys.issuedLogs(FALLBACK_CHAIN_ID, FALLBACK_PROXY_ADDRESS, {
              certificateId: certificateId ?? 0n,
            }),
            revoked ? ('with-revoked' as const) : ('issued-only' as const),
          ] as const,
          queryFn: skipToken,
        },
  )

  const lookup = useCallback(() => {
    if (certificateId === null) return
    if (requestedForId === certificateId && query.isError) {
      void query.refetch()
      return
    }
    setRequestedForId(certificateId)
  }, [certificateId, query, requestedForId])

  const state: TxProofLookupState = useMemo(() => {
    if (!isRequested) return 'idle'
    if (query.isFetching && !query.isSuccess) return 'loading'
    if (query.isError) return 'error'
    if (query.isSuccess) return 'loaded'
    return 'idle'
  }, [isRequested, query.isError, query.isFetching, query.isSuccess])

  return {
    state,
    proof: isRequested ? (query.data ?? null) : null,
    error: isRequested && query.isError ? normalizeGatewayError(query.error).message : null,
    lookup,
  }
}

/**
 * Domain hook orchestrating wallet-free public verification via local SHA-256 file hashing
 * or Certificate ID / QR lookup with isolated per-tab state and on-demand TX proof loading.
 */
export function useVerifyCertificate(
  options: UseVerifyCertificateOptions = {},
): UseVerifyCertificateResult {
  const {
    initialCertificateId,
    initialTab,
    onTabChange,
    onIdSubmit,
    onIdReset,
    gateway: injectedGateway,
    config: injectedConfig,
  } = options

  const runtime = useMemo(
    () => resolveRuntime({ gateway: injectedGateway, config: injectedConfig }),
    [injectedGateway, injectedConfig],
  )

  const initialIdText = normalizeInitialIdText(initialCertificateId)
  const [activeTab, setActiveTabState] = useState<VerifyMode>(
    initialTab ?? (initialIdText.length > 0 ? 'id' : 'file'),
  )
  const setActiveTab = useCallback(
    (nextTab: VerifyMode) => {
      setActiveTabState(nextTab)
      onTabChange?.(nextTab)
    },
    [onTabChange],
  )

  // --- File Verification State (Tab 1) ---
  const hashRequestSeq = useRef(0)
  const [isHashingLocal, setIsHashingLocal] = useState(false)
  const [selectedFile, setSelectedFile] = useState<{
    readonly fileName: string
    readonly fileSize: number
  } | null>(null)
  const [hashResult, setHashResult] = useState<DocumentHashResult | null>(null)
  const [hashError, setHashError] = useState<VerifyErrorState | null>(null)

  const fileHash = hashResult?.hash
  const canQueryFile = Boolean(fileHash && runtime.gateway && runtime.config)

  const fileQuery = useQuery(
    fileHash && runtime.gateway && runtime.config
      ? verifyByHashQueryOptions({
          documentHash: fileHash,
          gateway: runtime.gateway,
          config: runtime.config,
        })
      : {
          queryKey: gatewayKeys.verifyByHash(
            runtime.config?.chainId ?? FALLBACK_CHAIN_ID,
            runtime.config?.contractAddress ?? FALLBACK_PROXY_ADDRESS,
            fileHash ?? FALLBACK_ZERO_HASH,
          ),
          queryFn: skipToken,
        },
  )

  const verifyFile = useCallback(async (file: File) => {
    const seq = ++hashRequestSeq.current
    setSelectedFile({ fileName: file.name, fileSize: file.size })
    setHashResult(null)
    setHashError(null)
    setIsHashingLocal(true)

    try {
      const computed = await hashCertificateFile(file)
      if (seq !== hashRequestSeq.current) return
      setHashResult(computed)
    } catch (error) {
      if (seq !== hashRequestSeq.current) return
      if (error instanceof HasherError) {
        setHashError({
          code: error.code,
          message: error.message,
          source: 'hasher',
          isRetryable: error.code === 'FILE_READ_FAILED',
        })
      } else {
        setHashError({
          code: 'FILE_READ_FAILED',
          message: 'Gagal memproses file sertifikat secara lokal di browser.',
          source: 'hasher',
          isRetryable: false,
        })
      }
    } finally {
      if (seq === hashRequestSeq.current) {
        setIsHashingLocal(false)
      }
    }
  }, [])

  const retryFile = useCallback(() => {
    if (fileHash && runtime.gateway && runtime.config) {
      void fileQuery.refetch()
    }
  }, [fileHash, fileQuery, runtime.config, runtime.gateway])

  const resetFile = useCallback(() => {
    hashRequestSeq.current += 1
    setIsHashingLocal(false)
    setSelectedFile(null)
    setHashResult(null)
    setHashError(null)
  }, [])

  const fileError: VerifyErrorState | null = useMemo(() => {
    if (hashError) return hashError
    if (fileHash && runtime.configError) return runtime.configError
    if (fileHash && fileQuery.isError) return toGatewayErrorState(fileQuery.error, 'gateway')
    return null
  }, [fileHash, fileQuery.error, fileQuery.isError, hashError, runtime.configError])

  const filePhase: VerifyPhase = useMemo(() => {
    if (isHashingLocal) return 'hashing-local'
    if (fileError) return 'error'
    if (canQueryFile && (fileQuery.isLoading || (fileQuery.isFetching && !fileQuery.isSuccess))) {
      return 'rpc-loading'
    }
    if (canQueryFile && fileQuery.isSuccess && fileQuery.data) return 'success'
    return 'idle'
  }, [
    canQueryFile,
    fileError,
    fileQuery.data,
    fileQuery.isFetching,
    fileQuery.isLoading,
    fileQuery.isSuccess,
    isHashingLocal,
  ])

  const fileCertificate = fileQuery.data?.certificate ?? null
  const fileTxProof = useCertificateTxProof({
    certificateId: fileCertificate?.certificateId ?? null,
    revoked: fileCertificate?.revoked ?? false,
    gateway: runtime.gateway,
    config: runtime.config,
  })

  // --- Certificate ID / QR Verification State (Tab 2) ---
  const initialParsed = useMemo(
    () => (initialIdText ? parseCertificateIdInput(initialIdText) : null),
    [initialIdText],
  )

  const [idInputValue, setIdInputValueState] = useState<string>(initialIdText)
  const [submittedId, setSubmittedId] = useState<bigint | null>(
    initialParsed?.ok ? initialParsed.certificateId : null,
  )
  const [idValidationError, setIdValidationError] = useState<string | null>(
    initialParsed && !initialParsed.ok ? initialParsed.message : null,
  )

  const prevInitialIdRef = useRef(initialIdText)
  const prevInitialTabRef = useRef(initialTab)

  useEffect(() => {
    const idChanged = prevInitialIdRef.current !== initialIdText
    const tabChanged = prevInitialTabRef.current !== initialTab
    prevInitialIdRef.current = initialIdText
    prevInitialTabRef.current = initialTab

    if (!idChanged && !tabChanged) {
      return
    }

    if (idChanged) {
      if (!initialIdText) {
        setIdInputValueState('')
        setSubmittedId(null)
        setIdValidationError(null)
      } else {
        setIdInputValueState(initialIdText)
        const parsed = parseCertificateIdInput(initialIdText)
        if (parsed.ok) {
          setIdValidationError(null)
          setSubmittedId(parsed.certificateId)
        } else {
          setSubmittedId(null)
          setIdValidationError(parsed.message)
        }
      }
    }

    if (initialTab !== undefined) {
      setActiveTabState(initialTab)
    } else if (idChanged) {
      setActiveTabState(initialIdText.length > 0 ? 'id' : 'file')
    }
  }, [initialIdText, initialTab])

  const setIdInputValue = useCallback((value: string) => {
    setIdInputValueState(value)
    setIdValidationError(null)
  }, [])

  const canQueryId = Boolean(submittedId !== null && runtime.gateway && runtime.config)

  const idQuery = useQuery(
    submittedId !== null && runtime.gateway && runtime.config
      ? verifyByIdQueryOptions({
          certificateId: submittedId,
          gateway: runtime.gateway,
          config: runtime.config,
        })
      : {
          queryKey: gatewayKeys.verifyById(
            runtime.config?.chainId ?? FALLBACK_CHAIN_ID,
            runtime.config?.contractAddress ?? FALLBACK_PROXY_ADDRESS,
            submittedId ?? 0n,
          ),
          queryFn: skipToken,
        },
  )

  const submitId = useCallback(
    (rawOverride?: string) => {
      const targetText = rawOverride ?? idInputValue
      if (rawOverride !== undefined) {
        setIdInputValueState(rawOverride)
      }
      const parsed = parseCertificateIdInput(targetText)
      if (!parsed.ok) {
        setIdValidationError(parsed.message)
        return
      }

      setIdValidationError(null)
      onIdSubmit?.(parsed.certificateId)
      if (submittedId === parsed.certificateId && runtime.gateway && runtime.config) {
        void idQuery.refetch()
        return
      }
      setSubmittedId(parsed.certificateId)
    },
    [idInputValue, idQuery, onIdSubmit, runtime.config, runtime.gateway, submittedId],
  )

  const retryId = useCallback(() => {
    if (submittedId !== null && runtime.gateway && runtime.config) {
      void idQuery.refetch()
    }
  }, [idQuery, runtime.config, runtime.gateway, submittedId])

  const resetId = useCallback(() => {
    setIdInputValueState('')
    setSubmittedId(null)
    setIdValidationError(null)
    onIdReset?.()
  }, [onIdReset])

  const idError: VerifyErrorState | null = useMemo(() => {
    if (idValidationError) {
      return {
        code: 'INVALID_CERTIFICATE_ID',
        message: idValidationError,
        source: 'validation',
        isRetryable: false,
      }
    }
    if (submittedId !== null && runtime.configError) return runtime.configError
    if (submittedId !== null && idQuery.isError)
      return toGatewayErrorState(idQuery.error, 'gateway')
    return null
  }, [idQuery.error, idQuery.isError, idValidationError, runtime.configError, submittedId])

  const idPhase: VerifyPhase = useMemo(() => {
    if (idError) return 'error'
    if (canQueryId && (idQuery.isLoading || (idQuery.isFetching && !idQuery.isSuccess))) {
      return 'rpc-loading'
    }
    if (canQueryId && idQuery.isSuccess && idQuery.data) return 'success'
    return 'idle'
  }, [canQueryId, idError, idQuery.data, idQuery.isFetching, idQuery.isLoading, idQuery.isSuccess])

  const idCertificate = idQuery.data?.certificate ?? null
  const idTxProof = useCertificateTxProof({
    certificateId: idCertificate?.certificateId ?? null,
    revoked: idCertificate?.revoked ?? false,
    gateway: runtime.gateway,
    config: runtime.config,
  })

  return {
    activeTab,
    setActiveTab,
    config: runtime.config,
    configError: runtime.configError,
    file: {
      phase: filePhase,
      selectedFile,
      hashResult,
      result: fileQuery.data ?? null,
      error: fileError,
      txProof: fileTxProof,
      verifyFile,
      retry: retryFile,
      reset: resetFile,
    },
    id: {
      phase: idPhase,
      inputValue: idInputValue,
      submittedId,
      validationError: idValidationError,
      result: idQuery.data ?? null,
      error: idError,
      txProof: idTxProof,
      setInputValue: setIdInputValue,
      submit: submitId,
      retry: retryId,
      reset: resetId,
    },
  }
}

export interface PublicRegistryStats {
  readonly totalCertificates: bigint | null
  readonly blockNumber: bigint | null
  readonly status: 'loading' | 'connected' | 'offline' | 'unconfigured'
}

/**
 * Reads live registry count and latest block number from the read-only PublicGateway without Wallet.
 */
export function usePublicRegistryStats({
  gateway,
  config,
}: VerifyGatewayDeps): PublicRegistryStats {
  const runtime = useMemo(() => resolveRuntime({ gateway, config }), [config, gateway])
  const activeGateway = runtime.gateway
  const activeConfig = runtime.config
  const readBlockNumber = activeGateway?.getBlockNumber

  const totalQuery = useQuery(
    activeGateway && activeConfig
      ? {
          queryKey: gatewayKeys.totalCertificates(
            activeConfig.chainId,
            activeConfig.contractAddress,
          ),
          queryFn: ({ signal }) => activeGateway.getTotalCertificates({ signal }),
          staleTime: VERIFY_STALE_TIME_MS,
          retry: false,
          refetchOnWindowFocus: false,
        }
      : {
          queryKey: gatewayKeys.totalCertificates(FALLBACK_CHAIN_ID, FALLBACK_PROXY_ADDRESS),
          queryFn: skipToken,
        },
  )

  const blockQuery = useQuery(
    readBlockNumber && activeConfig
      ? {
          queryKey: gatewayKeys.blockNumber(activeConfig.chainId, activeConfig.contractAddress),
          queryFn: ({ signal }) => readBlockNumber({ signal }),
          staleTime: VERIFY_STALE_TIME_MS,
          retry: false,
          refetchOnWindowFocus: false,
        }
      : {
          queryKey: gatewayKeys.blockNumber(FALLBACK_CHAIN_ID, FALLBACK_PROXY_ADDRESS),
          queryFn: skipToken,
        },
  )

  if (!activeGateway || !activeConfig) {
    return { totalCertificates: null, blockNumber: null, status: 'unconfigured' }
  }

  if (totalQuery.isLoading) {
    return { totalCertificates: null, blockNumber: null, status: 'loading' }
  }

  if (totalQuery.isError) {
    return { totalCertificates: null, blockNumber: null, status: 'offline' }
  }

  return {
    totalCertificates: totalQuery.data ?? null,
    blockNumber: blockQuery.data ?? null,
    status: 'connected',
  }
}
