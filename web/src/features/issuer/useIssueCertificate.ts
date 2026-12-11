import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useRef, useState } from 'react'
import { getUtf8ByteLength } from '@/lib/format'
import {
  type Address,
  type Bytes32,
  type GatewayConfig,
  GatewayError,
  gatewayKeys,
  getGatewayConfig,
  getPublicGateway,
  getWalletGateway,
  type Hex,
  type IssueCertificateInput,
  type IssueCertificateResult,
  type IssueCertificateStage,
  normalizeGatewayError,
  type PublicGatewayPort,
  type SupportedChainId,
  shouldRetryGatewayQuery,
  type VerificationResult,
  type WalletGatewayPort,
} from '@/lib/gateway'
import { type DocumentHashResult, HasherError, hashCertificateFile } from '@/lib/hasher'

export const MAX_ISSUER_NAME_BYTES = 128
export const MAX_RECIPIENT_NAME_BYTES = 128
export const MAX_COURSE_TITLE_BYTES = 256
export const PRECHECK_STALE_TIME_MS = 30_000

const FALLBACK_CHAIN_ID: SupportedChainId = 11155111
const FALLBACK_PROXY_ADDRESS: Address = '0x0000000000000000000000000000000000000000'

export { getUtf8ByteLength }

export type IssueGatewayConfig = Pick<GatewayConfig, 'chainId' | 'contractAddress' | 'explorerUrl'>

export interface IssueCertificateDeps {
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: IssueGatewayConfig
  readonly issuerAddress?: Address | null
  readonly baseOrigin?: string
}

export interface IssueFormValues {
  readonly recipientName: string
  readonly courseTitle: string
  readonly issuerName: string
  readonly hasExpiration: boolean
  readonly expirationDate: string
  readonly privacyConfirmed: boolean
}

export interface IssueFormFieldErrors {
  readonly file?: string
  readonly recipientName?: string
  readonly courseTitle?: string
  readonly issuerName?: string
  readonly expirationDate?: string
  readonly privacyConfirmed?: string
}

export type PrecheckStatus = 'idle' | 'checking' | 'available' | 'duplicate' | 'error'

export type TxExecutionPhase = 'idle' | 'running' | 'success' | 'error'

export interface IssuedCertificateSummary {
  readonly certificateId: bigint | null
  readonly documentHash: Bytes32
  readonly txHash: Hex
  readonly blockNumber: bigint
  readonly recipientName: string
  readonly courseTitle: string
  readonly issuerName: string
  readonly expiresAt: number
  readonly issuerAddress: Address | null
  readonly verifyPath: string | null
  readonly verifyUrl: string | null
}

const INITIAL_FORM_VALUES: IssueFormValues = {
  recipientName: '',
  courseTitle: '',
  issuerName: '',
  hasExpiration: false,
  expirationDate: '',
  privacyConfirmed: false,
}

/**
 * Converts a `YYYY-MM-DD` date string into a local end-of-day (`23:59:59`) Unix timestamp (seconds)
 * and verifies it lies strictly in the future.
 */
export function parseExpirationDateInput(
  dateStr: string,
  nowSeconds = Math.floor(Date.now() / 1000),
):
  | { readonly ok: true; readonly timestamp: number }
  | { readonly ok: false; readonly message: string } {
  const trimmed = dateStr.trim()
  if (!trimmed) {
    return { ok: false, message: 'Pilih tanggal kedaluwarsa atau nonaktifkan batas masa berlaku.' }
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (!match) {
    return { ok: false, message: 'Format tanggal kedaluwarsa tidak valid.' }
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const localEndOfDay = new Date(year, month - 1, day, 23, 59, 59, 0)

  if (
    Number.isNaN(localEndOfDay.getTime()) ||
    localEndOfDay.getFullYear() !== year ||
    localEndOfDay.getMonth() !== month - 1 ||
    localEndOfDay.getDate() !== day
  ) {
    return { ok: false, message: 'Tanggal kedaluwarsa tidak valid.' }
  }

  const timestamp = Math.floor(localEndOfDay.getTime() / 1000)
  if (timestamp <= nowSeconds) {
    return { ok: false, message: 'Tanggal kedaluwarsa harus berada di masa depan.' }
  }

  return { ok: true, timestamp }
}

/** Validates metadata fields, byte limits, optional expiration timestamp, and privacy consent. */
export function validateIssueForm(
  values: IssueFormValues,
  hasDocumentHash: boolean,
  nowSeconds = Math.floor(Date.now() / 1000),
): {
  readonly isValid: boolean
  readonly errors: IssueFormFieldErrors
  readonly sanitized?: {
    readonly recipientName: string
    readonly courseTitle: string
    readonly issuerName: string
    readonly expiresAt: number
  }
} {
  const errors: {
    file?: string
    recipientName?: string
    courseTitle?: string
    issuerName?: string
    expirationDate?: string
    privacyConfirmed?: string
  } = {}

  if (!hasDocumentHash) {
    errors.file = 'Pilih file sertifikat (PDF, PNG, atau JPG) terlebih dahulu.'
  }

  const recipientName = values.recipientName.trim()
  if (!recipientName) {
    errors.recipientName = 'Nama penerima wajib diisi.'
  } else if (getUtf8ByteLength(recipientName) > MAX_RECIPIENT_NAME_BYTES) {
    errors.recipientName = `Nama penerima melebihi batas maksimal ${MAX_RECIPIENT_NAME_BYTES} byte UTF-8.`
  }

  const courseTitle = values.courseTitle.trim()
  if (!courseTitle) {
    errors.courseTitle = 'Judul program atau sertifikat wajib diisi.'
  } else if (getUtf8ByteLength(courseTitle) > MAX_COURSE_TITLE_BYTES) {
    errors.courseTitle = `Judul program melebihi batas maksimal ${MAX_COURSE_TITLE_BYTES} byte UTF-8.`
  }

  const issuerName = values.issuerName.trim()
  if (!issuerName) {
    errors.issuerName = 'Nama lembaga penerbit wajib diisi.'
  } else if (getUtf8ByteLength(issuerName) > MAX_ISSUER_NAME_BYTES) {
    errors.issuerName = `Nama penerbit melebihi batas maksimal ${MAX_ISSUER_NAME_BYTES} byte UTF-8.`
  }

  let expiresAt = 0
  if (values.hasExpiration) {
    const parsed = parseExpirationDateInput(values.expirationDate, nowSeconds)
    if (!parsed.ok) {
      errors.expirationDate = parsed.message
    } else {
      expiresAt = parsed.timestamp
    }
  }

  if (!values.privacyConfirmed) {
    errors.privacyConfirmed =
      'Konfirmasikan pemberitahuan privasi dan persetujuan penerima sebelum menerbitkan.'
  }

  const isValid = Object.keys(errors).length === 0
  return {
    isValid,
    errors,
    sanitized: isValid
      ? {
          recipientName,
          courseTitle,
          issuerName,
          expiresAt,
        }
      : undefined,
  }
}

function resolveOrigin(explicitOrigin?: string): string {
  if (explicitOrigin) {
    return explicitOrigin.replace(/\/+$/, '')
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '')
  }
  return ''
}

function getStageProgress(stage: IssueCertificateStage): { stepIndex: number; message: string } {
  switch (stage) {
    case 'precheck':
      return {
        stepIndex: 1,
        message: 'Memeriksa ketersediaan hash dokumen di kontrak Proxy...',
      }
    case 'wallet':
      return {
        stepIndex: 2,
        message: 'Menunggu persetujuan dan tanda tangan transaksi di Wallet...',
      }
    case 'confirm':
      return {
        stepIndex: 3,
        message: 'Transaksi dikirim ke jaringan. Menunggu konfirmasi blok...',
      }
  }
}

/**
 * Domain hook orchestrating local SHA-256 hashing, eager duplicate hash pre-check,
 * metadata/privacy validation, Wallet TX issuance with live 4-step progress,
 * and targeted TanStack Query invalidation.
 */
export function useIssueCertificate(deps: IssueCertificateDeps = {}) {
  const queryClient = useQueryClient()

  const { config, configError } = useMemo(() => {
    if (deps.config) {
      return { config: deps.config, configError: null as GatewayError | null }
    }
    try {
      const resolved = getGatewayConfig()
      return {
        config: {
          chainId: resolved.chainId,
          contractAddress: resolved.contractAddress,
          explorerUrl: resolved.explorerUrl,
        } satisfies IssueGatewayConfig,
        configError: null as GatewayError | null,
      }
    } catch (error) {
      return { config: null, configError: normalizeGatewayError(error) }
    }
  }, [deps.config])

  const resolvedPublicGateway = useMemo(() => {
    if (deps.publicGateway) return deps.publicGateway
    if (!config) return null
    try {
      return getPublicGateway()
    } catch {
      return null
    }
  }, [deps.publicGateway, config])

  const resolvedWalletGateway = useMemo(() => {
    if (deps.walletGateway) return deps.walletGateway
    if (!config) return null
    try {
      return getWalletGateway()
    } catch {
      return null
    }
  }, [deps.walletGateway, config])

  const [values, setValues] = useState<IssueFormValues>(INITIAL_FORM_VALUES)
  const [fieldErrors, setFieldErrors] = useState<IssueFormFieldErrors>({})
  const [selectedFile, setSelectedFile] = useState<{
    readonly fileName: string
    readonly fileSize: number
  } | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [isHashing, setIsHashing] = useState(false)
  const [hashResult, setHashResult] = useState<DocumentHashResult | null>(null)

  const [txPhase, setTxPhase] = useState<TxExecutionPhase>('idle')
  const [activeStepIndex, setActiveStepIndex] = useState(0)
  const [errorStepIndex, setErrorStepIndex] = useState<number | undefined>(undefined)
  const [statusMessage, setStatusMessage] = useState<string | undefined>(undefined)
  const [txError, setTxError] = useState<GatewayError | null>(null)
  const [issuedCertificate, setIssuedCertificate] = useState<IssuedCertificateSummary | null>(null)

  const fileRequestIdRef = useRef(0)
  const activeStepRef = useRef(0)

  const chainId = config?.chainId ?? FALLBACK_CHAIN_ID
  const proxyAddress = config?.contractAddress ?? FALLBACK_PROXY_ADDRESS

  const precheckQuery = useQuery({
    queryKey: hashResult
      ? gatewayKeys.verifyByHash(chainId, proxyAddress, hashResult.hash)
      : [...gatewayKeys.verifyRoot(chainId, proxyAddress), 'hash', 'idle'],
    queryFn: ({ signal }) => {
      if (!resolvedPublicGateway || !hashResult) {
        return Promise.resolve<VerificationResult>({ status: 'NOT_FOUND', certificate: null })
      }
      return resolvedPublicGateway.verifyByHash(hashResult.hash, { signal })
    },
    enabled: Boolean(resolvedPublicGateway && config && hashResult),
    staleTime: PRECHECK_STALE_TIME_MS,
    retry: shouldRetryGatewayQuery,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  })

  const precheckStatus: PrecheckStatus = useMemo(() => {
    if (!hashResult) return 'idle'
    if (precheckQuery.isPending) return 'checking'
    if (precheckQuery.error) return 'error'
    if (precheckQuery.data && precheckQuery.data.status !== 'NOT_FOUND') return 'duplicate'
    if (precheckQuery.data?.status === 'NOT_FOUND') return 'available'
    return 'idle'
  }, [hashResult, precheckQuery.isPending, precheckQuery.error, precheckQuery.data])

  const duplicateCertificate =
    precheckStatus === 'duplicate' ? (precheckQuery.data?.certificate ?? null) : null

  const precheckError = useMemo(() => {
    return precheckQuery.error ? normalizeGatewayError(precheckQuery.error) : null
  }, [precheckQuery.error])

  const updateField = useCallback(
    <K extends keyof IssueFormValues>(field: K, value: IssueFormValues[K]) => {
      setValues((prev) => ({ ...prev, [field]: value }))
      setFieldErrors((prev) => {
        if (field === 'hasExpiration' || field === 'expirationDate') {
          if (!prev.expirationDate) return prev
          const next = { ...prev }
          delete next.expirationDate
          return next
        }
        if (!(field in prev)) return prev
        const next = { ...prev }
        delete next[field as keyof IssueFormFieldErrors]
        return next
      })
    },
    [],
  )

  const clearFile = useCallback(() => {
    fileRequestIdRef.current += 1
    setSelectedFile(null)
    setHashResult(null)
    setFileError(null)
    setIsHashing(false)
    setTxError(null)
    setTxPhase('idle')
    setActiveStepIndex(0)
    setErrorStepIndex(undefined)
    setStatusMessage(undefined)
  }, [])

  const selectFile = useCallback(async (file: File) => {
    const requestId = ++fileRequestIdRef.current
    setSelectedFile({ fileName: file.name, fileSize: file.size })
    setHashResult(null)
    setFileError(null)
    setIsHashing(true)
    setTxError(null)
    setTxPhase('idle')
    setActiveStepIndex(0)
    setErrorStepIndex(undefined)
    setStatusMessage(undefined)
    setFieldErrors((prev) => {
      if (!prev.file) return prev
      const next = { ...prev }
      delete next.file
      return next
    })

    try {
      const computed = await hashCertificateFile(file)
      if (fileRequestIdRef.current !== requestId) return
      setHashResult(computed)
      setActiveStepIndex(1)
    } catch (error) {
      if (fileRequestIdRef.current !== requestId) return
      const message =
        error instanceof HasherError
          ? error.message
          : 'Gagal menghitung hash SHA-256 dokumen di browser.'
      setFileError(message)
      setErrorStepIndex(0)
    } finally {
      if (fileRequestIdRef.current === requestId) {
        setIsHashing(false)
      }
    }
  }, [])

  const issueMutation = useMutation({
    mutationFn: async (input: IssueCertificateInput): Promise<IssueCertificateResult> => {
      if (!resolvedWalletGateway) {
        throw (
          configError ??
          new GatewayError('CONFIG_INVALID', 'Konfigurasi Wallet Gateway belum siap.')
        )
      }

      return resolvedWalletGateway.issueCertificate(input, {
        onProgress: (stage) => {
          const { stepIndex, message } = getStageProgress(stage)
          activeStepRef.current = stepIndex
          setActiveStepIndex(stepIndex)
          setStatusMessage(message)
        },
      })
    },
  })

  const submit = useCallback(async () => {
    setTxError(null)
    const validation = validateIssueForm(values, Boolean(hashResult))
    setFieldErrors(validation.errors)

    if (!validation.isValid || !validation.sanitized || !hashResult) {
      return
    }

    if (precheckStatus === 'duplicate' && duplicateCertificate) {
      const duplicateErr = new GatewayError(
        'CONTRACT_REVERT',
        `Hash dokumen ini sudah terdaftar pada sertifikat #${duplicateCertificate.certificateId.toString()}.`,
        {
          revertName: 'DuplicateDocumentHash',
          revertArgs: [hashResult.hash, duplicateCertificate.certificateId],
          isRetryable: false,
        },
      )
      activeStepRef.current = 1
      setActiveStepIndex(1)
      setErrorStepIndex(1)
      setTxPhase('error')
      setTxError(duplicateErr)
      setStatusMessage(duplicateErr.message)
      return
    }

    const input: IssueCertificateInput = {
      documentHash: hashResult.hash,
      recipientName: validation.sanitized.recipientName,
      courseTitle: validation.sanitized.courseTitle,
      issuerName: validation.sanitized.issuerName,
      expiresAt: validation.sanitized.expiresAt,
    }

    activeStepRef.current = 1
    setTxPhase('running')
    setActiveStepIndex(1)
    setErrorStepIndex(undefined)
    setStatusMessage('Memulai pra-cek duplikasi dan persiapan transaksi...')

    try {
      const result = await issueMutation.mutateAsync(input)
      setTxPhase('success')
      setActiveStepIndex(4)
      setErrorStepIndex(undefined)
      setStatusMessage(
        result.certificateId !== null
          ? `Sertifikat #${result.certificateId.toString()} berhasil dicatat di blockchain.`
          : 'Transaksi penerbitan sertifikat berhasil dikonfirmasi di blockchain.',
      )

      const verifyPath =
        result.certificateId !== null ? `/verify?id=${result.certificateId.toString()}` : null
      const origin = resolveOrigin(deps.baseOrigin)
      const verifyUrl = verifyPath ? (origin ? `${origin}${verifyPath}` : verifyPath) : null

      setIssuedCertificate({
        certificateId: result.certificateId,
        documentHash: input.documentHash,
        txHash: result.txHash,
        blockNumber: result.blockNumber,
        recipientName: input.recipientName,
        courseTitle: input.courseTitle,
        issuerName: input.issuerName,
        expiresAt: input.expiresAt,
        issuerAddress: deps.issuerAddress ?? null,
        verifyPath,
        verifyUrl,
      })

      if (config) {
        const invalidations: Promise<void>[] = [
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.verifyByHash(
              config.chainId,
              config.contractAddress,
              input.documentHash,
            ),
          }),
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.totalCertificates(config.chainId, config.contractAddress),
          }),
          queryClient.invalidateQueries({
            queryKey: gatewayKeys.logsRoot(config.chainId, config.contractAddress),
          }),
        ]

        if (deps.issuerAddress) {
          invalidations.push(
            queryClient.invalidateQueries({
              queryKey: gatewayKeys.logsRoot(
                config.chainId,
                config.contractAddress,
                deps.issuerAddress,
              ),
            }),
          )
        }

        if (result.certificateId !== null) {
          invalidations.push(
            queryClient.invalidateQueries({
              queryKey: gatewayKeys.verifyById(
                config.chainId,
                config.contractAddress,
                result.certificateId,
              ),
            }),
          )
        }

        await Promise.allSettled(invalidations)
      }
    } catch (error) {
      const normalized = normalizeGatewayError(error)
      const failedStep =
        normalized.code === 'CONTRACT_REVERT' && normalized.revertName === 'DuplicateDocumentHash'
          ? 1
          : Math.max(activeStepRef.current, 2)
      setTxPhase('error')
      setErrorStepIndex(failedStep)
      setTxError(normalized)
      setStatusMessage(normalized.message)
    }
  }, [
    values,
    hashResult,
    precheckStatus,
    duplicateCertificate,
    issueMutation,
    deps.baseOrigin,
    deps.issuerAddress,
    config,
    queryClient,
  ])

  const resetAll = useCallback(() => {
    fileRequestIdRef.current += 1
    activeStepRef.current = 0
    setValues(INITIAL_FORM_VALUES)
    setFieldErrors({})
    setSelectedFile(null)
    setFileError(null)
    setIsHashing(false)
    setHashResult(null)
    setTxPhase('idle')
    setActiveStepIndex(0)
    setErrorStepIndex(undefined)
    setStatusMessage(undefined)
    setTxError(null)
    setIssuedCertificate(null)
  }, [])

  const dismissTxError = useCallback(() => {
    setTxError(null)
    if (txPhase === 'error') {
      setTxPhase('idle')
      setErrorStepIndex(undefined)
      setStatusMessage(undefined)
    }
  }, [txPhase])

  return {
    config,
    configError,
    values,
    fieldErrors,
    updateField,
    selectedFile,
    fileError,
    isHashing,
    hashResult,
    selectFile,
    clearFile,
    precheckStatus,
    duplicateCertificate,
    precheckError,
    retryPrecheck: () => void precheckQuery.refetch(),
    txPhase,
    activeStepIndex,
    errorStepIndex,
    statusMessage,
    txError,
    isSubmitting: issueMutation.isPending || txPhase === 'running',
    issuedCertificate,
    submit,
    resetAll,
    dismissTxError,
  }
}
