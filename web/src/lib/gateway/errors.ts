import {
  BaseError,
  ChainMismatchError,
  ContractFunctionRevertedError,
  decodeErrorResult,
  type Hex,
  HttpRequestError,
  InsufficientFundsError,
  LimitExceededRpcError,
  RpcRequestError,
  SwitchChainError,
  TimeoutError,
  UserRejectedRequestError,
} from 'viem'
import { certificateRegistryAbi } from './abi'

export type GatewayErrorCode =
  | 'USER_REJECTED'
  | 'WRONG_CHAIN'
  | 'INSUFFICIENT_FUNDS'
  | 'RPC_NETWORK_ERROR'
  | 'CONTRACT_REVERT'
  | 'WALLET_NOT_CONNECTED'
  | 'CONFIG_INVALID'
  | 'ABORTED'
  | 'UNKNOWN'

export type ContractErrorName = Extract<
  (typeof certificateRegistryAbi)[number],
  { type: 'error' }
>['name']

export interface GatewayErrorDetails {
  readonly revertName?: ContractErrorName | string
  readonly revertArgs?: readonly unknown[]
  readonly isRetryable?: boolean
  readonly cause?: unknown
}

const MAX_GATEWAY_RETRY_ATTEMPTS = 2

const CONTRACT_ERROR_MESSAGES: Partial<Record<ContractErrorName, string>> = {
  ZeroAddress: 'Alamat wallet tidak boleh berupa alamat nol (0x000...000).',
  AlreadyIssuer: 'Alamat wallet ini sudah terdaftar sebagai Authorized Issuer aktif.',
  NotAnIssuer: 'Alamat wallet ini bukan Authorized Issuer aktif.',
  NotAuthorizedIssuer:
    'Wallet Anda tidak memiliki status Authorized Issuer untuk menerbitkan sertifikat.',
  UnauthorizedRevoker: 'Hanya Owner kontrak atau penerbit asli yang dapat mencabut sertifikat ini.',
  OwnershipRenunciationDisabled:
    'Fitur pelepasan kepemilikan dinonaktifkan untuk keamanan kontrak.',
  EmptyDocumentHash: 'Hash dokumen SHA-256 tidak valid atau kosong.',
  DuplicateDocumentHash: 'Hash dokumen ini sudah terdaftar pada sertifikat lain di blockchain.',
  InvalidExpirationTimestamp: 'Tanggal kedaluwarsa harus berada di masa depan.',
  EmptyIssuerName: 'Nama penerbit wajib diisi.',
  EmptyRecipientName: 'Nama penerima wajib diisi.',
  EmptyCourseTitle: 'Judul program/sertifikat wajib diisi.',
  EmptyRevocationReason: 'Alasan pencabutan wajib diisi.',
  IssuerNameTooLong: 'Nama penerbit melebihi batas maksimal 128 byte.',
  RecipientNameTooLong: 'Nama penerima melebihi batas maksimal 128 byte.',
  CourseTitleTooLong: 'Judul program melebihi batas maksimal 256 byte.',
  RevocationReasonTooLong: 'Alasan pencabutan melebihi batas maksimal 256 byte.',
  CertificateNotFound: 'Sertifikat dengan ID tersebut tidak ditemukan di kontrak.',
  CertificateAlreadyRevoked: 'Sertifikat ini sudah berstatus dicabut sebelumnya.',
  OwnableUnauthorizedAccount: 'Aksi ini hanya dapat dijalankan oleh Owner kontrak.',
  OwnableInvalidOwner: 'Alamat calon Owner tidak valid.',
}

/** Normalized domain error thrown by Blockchain Gateway operations. */
export class GatewayError extends Error {
  readonly code: GatewayErrorCode
  readonly revertName?: ContractErrorName | string
  readonly revertArgs?: readonly unknown[]
  readonly isRetryable: boolean

  constructor(code: GatewayErrorCode, message: string, details: GatewayErrorDetails = {}) {
    super(message, details.cause !== undefined ? { cause: details.cause } : undefined)
    this.name = 'GatewayError'
    this.code = code
    this.revertName = details.revertName
    this.revertArgs = details.revertArgs
    this.isRetryable = details.isRetryable ?? code === 'RPC_NETWORK_ERROR'
  }
}

function getNumericErrorCode(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) {
    return undefined
  }
  const candidate = (error as { code?: unknown }).code
  return typeof candidate === 'number' ? candidate : undefined
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const msg = (error as { message?: unknown }).message
    if (typeof msg === 'string') {
      return msg
    }
  }
  return typeof error === 'string' ? error : ''
}

export function assertNotAborted(
  signal?: AbortSignal,
  message = 'Permintaan data blockchain dibatalkan.',
): void {
  if (signal?.aborted) {
    throw new GatewayError('ABORTED', message, {
      isRetryable: false,
      cause: signal.reason,
    })
  }
}

function isAbortSignalError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true
  }
  if (error instanceof Error && error.name === 'AbortError') {
    return true
  }
  return false
}

function isInsufficientFundsMessage(message: string): boolean {
  return /insufficient funds|exceeds the balance of the account/i.test(message)
}

function isUserRejectedLike(error: unknown): boolean {
  const code = getNumericErrorCode(error)
  if (code === 4001) {
    return true
  }
  const message = getErrorMessage(error)
  return /user rejected|user denied|rejected the request/i.test(message)
}

function decodeRevertedContractError(reverted: ContractFunctionRevertedError): GatewayError {
  let errorName = reverted.data?.errorName
  let args: readonly unknown[] | undefined = reverted.data?.args

  if (!errorName && reverted.raw && reverted.raw !== '0x') {
    try {
      const decoded = decodeErrorResult({
        abi: certificateRegistryAbi,
        data: reverted.raw as Hex,
      })
      errorName = decoded.errorName
      args = decoded.args
    } catch {
      // Leave errorName undefined when revert payload does not match CertificateRegistry ABI.
    }
  }

  const mappedMessage =
    (errorName && CONTRACT_ERROR_MESSAGES[errorName as ContractErrorName]) ||
    reverted.reason ||
    'Transaksi ditolak oleh Smart Contract.'

  return new GatewayError('CONTRACT_REVERT', mappedMessage, {
    revertName: errorName,
    revertArgs: args,
    isRetryable: false,
    cause: reverted,
  })
}

function normalizeViemBaseError(error: BaseError): GatewayError | null {
  const rejected = error.walk(
    (err) => err instanceof UserRejectedRequestError || getNumericErrorCode(err) === 4001,
  )
  if (rejected) {
    return new GatewayError(
      'USER_REJECTED',
      'Transaksi atau permintaan jaringan dibatalkan melalui Wallet.',
      { isRetryable: false, cause: error },
    )
  }

  const chainErr = error.walk(
    (err) => err instanceof ChainMismatchError || err instanceof SwitchChainError,
  )
  if (chainErr) {
    return new GatewayError(
      'WRONG_CHAIN',
      'Jaringan Wallet tidak sesuai dengan jaringan target aplikasi. Silakan pindah jaringan.',
      { isRetryable: false, cause: error },
    )
  }

  const reverted = error.walk((err) => err instanceof ContractFunctionRevertedError)
  if (reverted instanceof ContractFunctionRevertedError) {
    return decodeRevertedContractError(reverted)
  }

  const insufficientFunds = error.walk(
    (err) =>
      err instanceof InsufficientFundsError || isInsufficientFundsMessage(getErrorMessage(err)),
  )
  if (insufficientFunds) {
    return new GatewayError(
      'INSUFFICIENT_FUNDS',
      'Saldo token uji tidak mencukupi untuk membayar biaya gas transaksi.',
      { isRetryable: false, cause: error },
    )
  }

  const rpcErr = error.walk(
    (err) =>
      err instanceof HttpRequestError ||
      err instanceof TimeoutError ||
      err instanceof LimitExceededRpcError ||
      err instanceof RpcRequestError,
  )
  if (rpcErr) {
    return new GatewayError(
      'RPC_NETWORK_ERROR',
      'Koneksi ke node RPC blockchain gagal atau timeout. Periksa jaringan lalu coba lagi.',
      { isRetryable: true, cause: error },
    )
  }

  return null
}

/**
 * Normalizes raw Viem, Wagmi, EIP-1193 wallet, or abort errors into a typed `GatewayError`.
 */
export function normalizeGatewayError(error: unknown): GatewayError {
  if (error instanceof GatewayError) {
    return error
  }

  if (isAbortSignalError(error)) {
    return new GatewayError('ABORTED', 'Permintaan data blockchain dibatalkan.', {
      isRetryable: false,
      cause: error,
    })
  }

  if (error instanceof BaseError) {
    const mapped = normalizeViemBaseError(error)
    if (mapped) {
      return mapped
    }
  }

  if (isUserRejectedLike(error)) {
    return new GatewayError(
      'USER_REJECTED',
      'Transaksi atau permintaan jaringan dibatalkan melalui Wallet.',
      { isRetryable: false, cause: error },
    )
  }

  const message = getErrorMessage(error)

  if (isInsufficientFundsMessage(message)) {
    return new GatewayError(
      'INSUFFICIENT_FUNDS',
      'Saldo token uji tidak mencukupi untuk membayar biaya gas transaksi.',
      { isRetryable: false, cause: error },
    )
  }

  if (
    error instanceof TypeError ||
    /network|fetch|timeout|econnrefused|503|429|rate limit/i.test(message)
  ) {
    return new GatewayError(
      'RPC_NETWORK_ERROR',
      'Koneksi ke node RPC blockchain terganggu. Coba beberapa saat lagi.',
      { isRetryable: true, cause: error },
    )
  }

  return new GatewayError(
    'UNKNOWN',
    message || 'Terjadi kesalahan tidak terduga saat berkomunikasi dengan blockchain.',
    { isRetryable: false, cause: error },
  )
}

/**
 * Selective TanStack Query retry predicate: retries only transient RPC/network failures.
 */
export function shouldRetryGatewayQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_GATEWAY_RETRY_ATTEMPTS) {
    return false
  }
  return normalizeGatewayError(error).isRetryable
}
