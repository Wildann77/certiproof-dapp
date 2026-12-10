import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HasherError, hashCertificateFile, MAX_CERTIFICATE_FILE_BYTES } from '@/lib/hasher'

const PDF_HEADER = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]) // %PDF-1.7
const PNG_HEADER = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const JPG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])

function buildBinaryFile(
  header: Uint8Array,
  body: string | Uint8Array,
  name: string,
  type: string,
): File {
  const payload = typeof body === 'string' ? new TextEncoder().encode(body) : body
  const bytes = new Uint8Array(header.length + payload.length)
  bytes.set(header, 0)
  bytes.set(payload, header.length)
  return new File([bytes], name, { type })
}

function sha256Hex(bytes: Uint8Array): `0x${string}` {
  return `0x${createHash('sha256').update(bytes).digest('hex')}`
}

describe('Client-Side Document Hasher', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('produces deterministic 0x-prefixed bytes32 SHA-256 hash matching binary contents', async () => {
    const fileA = buildBinaryFile(PDF_HEADER, 'cert-content-v1', 'cert-a.pdf', 'application/pdf')
    const fileB = buildBinaryFile(PDF_HEADER, 'cert-content-v1', 'cert-b.pdf', 'application/pdf')

    const expectedBytes = new Uint8Array(await fileA.arrayBuffer())
    const expectedHash = sha256Hex(expectedBytes)

    const resultA = await hashCertificateFile(fileA)
    const resultB = await hashCertificateFile(fileB)

    expect(resultA.hash).toBe(expectedHash)
    expect(resultA.hash).toMatch(/^0x[0-9a-f]{64}$/)
    expect(resultB.hash).toBe(resultA.hash)
    expect(resultA.format).toBe('pdf')
    expect(resultA.fileName).toBe('cert-a.pdf')
    expect(resultA.fileSize).toBe(expectedBytes.length)
  })

  it('produces a different hash when even a single byte changes', async () => {
    const original = buildBinaryFile(PDF_HEADER, 'certificate-100', 'cert.pdf', 'application/pdf')
    const tampered = buildBinaryFile(PDF_HEADER, 'certificate-101', 'cert.pdf', 'application/pdf')

    const originalResult = await hashCertificateFile(original)
    const tamperedResult = await hashCertificateFile(tampered)

    expect(originalResult.hash).not.toBe(tamperedResult.hash)
  })

  it('accepts valid PDF, PNG, and JPG/JPEG files with matching magic bytes', async () => {
    const pdf = buildBinaryFile(PDF_HEADER, 'pdf-body', 'diploma.PDF', 'application/pdf')
    const png = buildBinaryFile(PNG_HEADER, 'png-body', 'badge.png', 'image/png')
    const jpg = buildBinaryFile(JPG_HEADER, 'jpg-body', 'scan.jpg', 'image/jpeg')
    const jpegNoMime = buildBinaryFile(JPG_HEADER, 'jpeg-body', 'scan.jpeg', '')

    expect((await hashCertificateFile(pdf)).format).toBe('pdf')
    expect((await hashCertificateFile(png)).format).toBe('png')
    expect((await hashCertificateFile(jpg)).format).toBe('jpg')
    expect((await hashCertificateFile(jpegNoMime)).format).toBe('jpg')
  })

  it('accepts a valid file up to exactly MAX_CERTIFICATE_FILE_BYTES (10 MB)', async () => {
    const body = new Uint8Array(MAX_CERTIFICATE_FILE_BYTES - PDF_HEADER.length)
    const maxFile = buildBinaryFile(PDF_HEADER, body, 'max.pdf', 'application/pdf')

    const result = await hashCertificateFile(maxFile)
    expect(result.fileSize).toBe(MAX_CERTIFICATE_FILE_BYTES)
    expect(result.hash).toMatch(/^0x[0-9a-f]{64}$/)
  })

  it('rejects files exceeding 10 MB with FILE_TOO_LARGE before hashing', async () => {
    const oversizedBody = new Uint8Array(MAX_CERTIFICATE_FILE_BYTES - PDF_HEADER.length + 1)
    const oversizedFile = buildBinaryFile(
      PDF_HEADER,
      oversizedBody,
      'too-big.pdf',
      'application/pdf',
    )
    const digestSpy = vi.spyOn(globalThis.crypto.subtle, 'digest')

    await expect(hashCertificateFile(oversizedFile)).rejects.toMatchObject({
      name: 'HasherError',
      code: 'FILE_TOO_LARGE',
    })
    expect(digestSpy).not.toHaveBeenCalled()
  })

  it('rejects empty 0-byte files with EMPTY_FILE', async () => {
    const emptyFile = new File([], 'empty.pdf', { type: 'application/pdf' })

    await expect(hashCertificateFile(emptyFile)).rejects.toMatchObject({
      name: 'HasherError',
      code: 'EMPTY_FILE',
    })
  })

  it('rejects unsupported formats, mismatched extensions, and spoofed magic bytes', async () => {
    const textFile = new File(['hello world'], 'notes.txt', { type: 'text/plain' })
    const svgFile = new File(['<svg></svg>'], 'vector.svg', { type: 'image/svg+xml' })
    const fakePdf = new File(['not really a pdf'], 'fake.pdf', { type: 'application/pdf' })
    const renamedExe = buildBinaryFile(PDF_HEADER, 'payload', 'malware.exe', 'application/pdf')
    const pngNamedAsPdf = buildBinaryFile(
      PNG_HEADER,
      'png-bytes',
      'disguised.pdf',
      'application/pdf',
    )
    const shortHeader = new File([new Uint8Array([0x25, 0x50])], 'short.pdf', {
      type: 'application/pdf',
    })

    for (const invalidFile of [
      textFile,
      svgFile,
      fakePdf,
      renamedExe,
      pngNamedAsPdf,
      shortHeader,
    ]) {
      await expect(hashCertificateFile(invalidFile)).rejects.toMatchObject({
        name: 'HasherError',
        code: 'UNSUPPORTED_FILE_TYPE',
      })
    }
  })

  it('throws CRYPTO_UNAVAILABLE when Web Crypto SubtleCrypto is missing', async () => {
    const validFile = buildBinaryFile(PDF_HEADER, 'body', 'cert.pdf', 'application/pdf')
    vi.stubGlobal('crypto', undefined)

    await expect(hashCertificateFile(validFile)).rejects.toSatisfy(
      (err: unknown) => err instanceof HasherError && err.code === 'CRYPTO_UNAVAILABLE',
    )
  })

  it('throws FILE_READ_FAILED when file reading rejects', async () => {
    const validFile = buildBinaryFile(PDF_HEADER, 'body', 'cert.pdf', 'application/pdf')
    vi.spyOn(validFile, 'arrayBuffer').mockRejectedValue(new Error('Disk read error'))

    await expect(hashCertificateFile(validFile)).rejects.toMatchObject({
      name: 'HasherError',
      code: 'FILE_READ_FAILED',
    })
  })
})
