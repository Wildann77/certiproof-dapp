export type HexBytes32 = `0x${string}`

export type CertificateFileFormat = 'pdf' | 'png' | 'jpg'

export type HasherErrorCode =
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'CRYPTO_UNAVAILABLE'
  | 'FILE_READ_FAILED'

export interface DocumentHashResult {
  readonly hash: HexBytes32
  readonly fileName: string
  readonly fileSize: number
  readonly mimeType: string
  readonly format: CertificateFileFormat
}

export const MAX_CERTIFICATE_FILE_BYTES = 10 * 1024 * 1024

interface FormatSpec {
  readonly format: CertificateFileFormat
  readonly extensions: readonly string[]
  readonly mimeTypes: readonly string[]
  readonly magicBytes: readonly number[]
}

const FORMAT_SPECS: readonly FormatSpec[] = [
  {
    format: 'pdf',
    extensions: ['.pdf'],
    mimeTypes: ['application/pdf'],
    magicBytes: [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
  },
  {
    format: 'png',
    extensions: ['.png'],
    mimeTypes: ['image/png'],
    magicBytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  {
    format: 'jpg',
    extensions: ['.jpg', '.jpeg'],
    mimeTypes: ['image/jpeg', 'image/jpg'],
    magicBytes: [0xff, 0xd8, 0xff],
  },
]

/** Typed domain error raised by client-side document validation or hashing. */
export class HasherError extends Error {
  readonly code: HasherErrorCode

  constructor(code: HasherErrorCode, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'HasherError'
    this.code = code
  }
}

function extractExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.')
  if (dotIndex <= 0 || dotIndex === fileName.length - 1) {
    return ''
  }
  return fileName.slice(dotIndex).toLowerCase()
}

function resolveDeclaredFormat(file: File): FormatSpec {
  const extension = extractExtension(file.name)
  const mimeType = file.type.trim().toLowerCase()

  const matched = FORMAT_SPECS.find((spec) => {
    if (mimeType.length > 0) {
      const mimeMatches = spec.mimeTypes.includes(mimeType)
      const extMatches = extension.length === 0 || spec.extensions.includes(extension)
      return mimeMatches && extMatches
    }
    return extension.length > 0 && spec.extensions.includes(extension)
  })

  if (!matched) {
    throw new HasherError(
      'UNSUPPORTED_FILE_TYPE',
      'Format file tidak didukung. Gunakan dokumen PDF, PNG, atau JPG/JPEG yang valid.',
    )
  }

  return matched
}

function matchesMagicBytes(bytes: Uint8Array, expected: readonly number[]): boolean {
  if (bytes.length < expected.length) {
    return false
  }
  return expected.every((byte, index) => bytes[index] === byte)
}

function bytesToHex32(buffer: ArrayBuffer): HexBytes32 {
  const bytes = new Uint8Array(buffer)
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `0x${hex}`
}

/**
 * Validates a certificate file (PDF/PNG/JPG, <= 10 MB, matching magic bytes)
 * and computes its SHA-256 digest locally using the Web Crypto API.
 */
export async function hashCertificateFile(file: File): Promise<DocumentHashResult> {
  if (file.size === 0) {
    throw new HasherError('EMPTY_FILE', 'File kosong (0 byte) tidak dapat diproses.')
  }

  if (file.size > MAX_CERTIFICATE_FILE_BYTES) {
    throw new HasherError('FILE_TOO_LARGE', 'Ukuran file melebihi batas maksimal 10 MB.')
  }

  const spec = resolveDeclaredFormat(file)

  let buffer: ArrayBuffer
  try {
    buffer = await file.arrayBuffer()
  } catch (error) {
    throw new HasherError(
      'FILE_READ_FAILED',
      'Gagal membaca file dari perangkat Anda. Pastikan file dapat diakses lalu coba lagi.',
      { cause: error },
    )
  }

  const headerBytes = new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 8))
  if (!matchesMagicBytes(headerBytes, spec.magicBytes)) {
    throw new HasherError(
      'UNSUPPORTED_FILE_TYPE',
      'Isi biner file tidak cocok dengan format PDF, PNG, atau JPG/JPEG yang dideklarasikan.',
    )
  }

  const subtle = globalThis.crypto?.subtle
  if (!subtle || typeof subtle.digest !== 'function') {
    throw new HasherError(
      'CRYPTO_UNAVAILABLE',
      'Web Crypto API (SHA-256) tidak tersedia di browser atau konteks non-HTTPS ini.',
    )
  }

  let digestBuffer: ArrayBuffer
  try {
    digestBuffer = await subtle.digest('SHA-256', buffer)
  } catch (error) {
    throw new HasherError(
      'CRYPTO_UNAVAILABLE',
      'Gagal menghitung hash SHA-256 menggunakan Web Crypto API.',
      { cause: error },
    )
  }

  return {
    hash: bytesToHex32(digestBuffer),
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || spec.mimeTypes[0] || 'application/octet-stream',
    format: spec.format,
  }
}
