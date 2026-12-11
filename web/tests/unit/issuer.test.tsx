import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IssueCertificateForm } from '@/features/issuer/IssueCertificateForm'
import { IssuerHistoryTable } from '@/features/issuer/IssuerHistoryTable'
import { validateRevocationReason } from '@/features/issuer/RevokeCertificateDialog'
import {
  getUtf8ByteLength,
  type IssueGatewayConfig,
  parseExpirationDateInput,
  validateIssueForm,
} from '@/features/issuer/useIssueCertificate'
import { filterCertificateHistory } from '@/features/issuer/useIssuerHistory'
import {
  type Address,
  type CertificateIssuedEvent,
  type CertificateRecord,
  type CertificateRevokedEvent,
  GatewayError,
  gatewayKeys,
  type Hex,
  type IssueCertificateOptions,
  type IssueCertificateResult,
  type PublicGatewayPort,
  resetGatewayConfigCache,
  type TxExecutionResult,
  type WalletGatewayPort,
} from '@/lib/gateway'

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const PROXY_ADDRESS = '0x2222222222222222222222222222222222222222' as Address
const ISSUER_ADDRESS = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const SAMPLE_TX_HASH = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' as Hex

const TEST_CONFIG: IssueGatewayConfig = {
  chainId: 11155111,
  contractAddress: PROXY_ADDRESS,
  explorerUrl: 'https://sepolia.etherscan.io',
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        retryDelay: 0,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
      },
    },
  })
}

function renderWithQuery(ui: ReactNode, queryClient = createTestQueryClient()) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

function createMockPublicGateway(overrides: Partial<PublicGatewayPort> = {}): PublicGatewayPort {
  return {
    verifyByHash: vi.fn().mockResolvedValue({ status: 'NOT_FOUND', certificate: null }),
    verifyById: vi.fn().mockResolvedValue({ status: 'NOT_FOUND', certificate: null }),
    batchVerifyByIds: vi.fn().mockResolvedValue([]),
    getRoleStatus: vi.fn(),
    getTotalCertificates: vi.fn().mockResolvedValue(0n),
    getCertificateIssuedLogs: vi.fn().mockResolvedValue([]),
    getCertificateRevokedLogs: vi.fn().mockResolvedValue([]),
    getIssuerRoleLogs: vi.fn().mockResolvedValue([]),
    getUpgradedLogs: vi.fn().mockResolvedValue([]),
    ...overrides,
  }
}

function createMockWalletGateway(overrides: Partial<WalletGatewayPort> = {}): WalletGatewayPort {
  return {
    issueCertificate: vi.fn().mockResolvedValue({
      certificateId: 42n,
      txHash: SAMPLE_TX_HASH,
      blockNumber: 12345n,
    } satisfies IssueCertificateResult),
    revokeCertificate: vi.fn(),
    grantIssuer: vi.fn(),
    revokeIssuer: vi.fn(),
    transferOwnership: vi.fn(),
    acceptOwnership: vi.fn(),
    ...overrides,
  }
}

function createValidPdfFile(
  name = 'sertifikat.pdf',
  body = '%PDF-1.7\nCertiProof Issuer Sample',
): File {
  const bytes = new TextEncoder().encode(body)
  const file = new File([bytes], name, { type: 'application/pdf' })
  Object.defineProperty(file, 'arrayBuffer', {
    configurable: true,
    value: () =>
      Promise.resolve(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
  })
  return file
}

function selectCertificateFile(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  fireEvent.change(input, { target: { files: [file] } })
}

function fillRequiredMetadata() {
  fireEvent.change(screen.getByLabelText(/Nama Penerima/i), {
    target: { value: 'Siti Rahmawati' },
  })
  fireEvent.change(screen.getByLabelText(/Nama Lembaga Penerbit/i), {
    target: { value: 'Akademi Kriptografi Nusantara' },
  })
  fireEvent.change(screen.getByLabelText(/Judul Program/i), {
    target: { value: 'Bootcamp Smart Contract Security 2026' },
  })
}

describe('T028 Certificate Issuance Domain & Form', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    resetGatewayConfigCache()
  })

  describe('pure validation & date helpers', () => {
    it('measures UTF-8 byte lengths accurately for multi-byte characters', () => {
      expect(getUtf8ByteLength('abc')).toBe(3)
      expect(getUtf8ByteLength('🔥')).toBe(4)
    })

    it('parses YYYY-MM-DD to local 23:59:59 Unix timestamp and rejects past dates', () => {
      const nowSeconds = Math.floor(new Date(2026, 5, 10, 12, 0, 0).getTime() / 1000)
      const future = parseExpirationDateInput('2026-06-15', nowSeconds)
      expect(future.ok).toBe(true)
      if (future.ok) {
        const expected = Math.floor(new Date(2026, 5, 15, 23, 59, 59, 0).getTime() / 1000)
        expect(future.timestamp).toBe(expected)
      }

      const past = parseExpirationDateInput('2026-06-09', nowSeconds)
      expect(past.ok).toBe(false)
    })

    it('validates empty fields, UTF-8 byte limits, expiration, and privacy consent', () => {
      const tooLongRecipient = 'a'.repeat(129)
      const invalid = validateIssueForm(
        {
          recipientName: tooLongRecipient,
          courseTitle: '',
          issuerName: ' ',
          hasExpiration: true,
          expirationDate: '2020-01-01',
          privacyConfirmed: false,
        },
        false,
        1_780_000_000,
      )

      expect(invalid.isValid).toBe(false)
      expect(invalid.errors.file).toBeDefined()
      expect(invalid.errors.recipientName).toMatch(/128 byte/)
      expect(invalid.errors.courseTitle).toBeDefined()
      expect(invalid.errors.issuerName).toBeDefined()
      expect(invalid.errors.expirationDate).toBeDefined()
      expect(invalid.errors.privacyConfirmed).toBeDefined()
    })
  })

  describe('IssueCertificateForm', () => {
    it('hashes file locally, runs eager duplicate check, and blocks duplicate hash before wallet prompt', async () => {
      const duplicateRecord: CertificateRecord = {
        certificateId: 7n,
        documentHash: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        issuer: ISSUER_ADDRESS,
        issuedAt: 1_760_000_000,
        revoked: false,
        expiresAt: 0,
        revokedAt: 0,
        issuerName: 'Akademi Kriptografi',
        recipientName: 'Budi Santoso',
        courseTitle: 'Solidity Audit',
        revocationReason: '',
      }
      const publicGateway = createMockPublicGateway({
        verifyByHash: vi.fn().mockResolvedValue({
          status: 'VALID',
          certificate: duplicateRecord,
        }),
      })
      const walletGateway = createMockWalletGateway()

      renderWithQuery(
        <IssueCertificateForm
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
          issuerAddress={ISSUER_ADDRESS}
          baseOrigin="https://certiproof.example"
        />,
      )

      selectCertificateFile(createValidPdfFile())

      await waitFor(() => {
        expect(screen.getByTestId('issue-hash-preview')).toBeInTheDocument()
      })

      await waitFor(() => {
        expect(screen.getByText(/Hash sudah terdaftar/i)).toBeInTheDocument()
      })

      expect(screen.getByText(/#7/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Terbitkan Sertifikat On-Chain/i })).toBeDisabled()
      expect(walletGateway.issueCertificate).not.toHaveBeenCalled()
    })

    it('requires privacy consent before calling walletGateway', async () => {
      const publicGateway = createMockPublicGateway()
      const walletGateway = createMockWalletGateway()

      renderWithQuery(
        <IssueCertificateForm
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
          issuerAddress={ISSUER_ADDRESS}
          baseOrigin="https://certiproof.example"
        />,
      )

      selectCertificateFile(createValidPdfFile())
      await waitFor(() => {
        expect(screen.getByText(/Hash unik — siap didaftarkan/i)).toBeInTheDocument()
      })

      fillRequiredMetadata()
      fireEvent.click(screen.getByRole('button', { name: /Terbitkan Sertifikat On-Chain/i }))

      await waitFor(() => {
        expect(
          screen.getByText(/Konfirmasikan pemberitahuan privasi dan persetujuan penerima/i),
        ).toBeInTheDocument()
      })
      expect(walletGateway.issueCertificate).not.toHaveBeenCalled()
    })

    it('issues certificate through TxStepper, invalidates caches, and renders QR + ProofInspector', async () => {
      const queryClient = createTestQueryClient()
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
      const publicGateway = createMockPublicGateway()
      const walletGateway = createMockWalletGateway({
        issueCertificate: vi.fn(async (_input, options?: IssueCertificateOptions) => {
          options?.onProgress?.('precheck')
          options?.onProgress?.('wallet')
          options?.onProgress?.('confirm')
          return {
            certificateId: 42n,
            txHash: SAMPLE_TX_HASH,
            blockNumber: 9001n,
          }
        }),
      })

      renderWithQuery(
        <IssueCertificateForm
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
          issuerAddress={ISSUER_ADDRESS}
          baseOrigin="https://certiproof.example"
        />,
        queryClient,
      )

      selectCertificateFile(createValidPdfFile())
      await waitFor(() => {
        expect(screen.getByText(/Hash unik — siap didaftarkan/i)).toBeInTheDocument()
      })

      fillRequiredMetadata()
      fireEvent.click(screen.getByLabelText(/Tetapkan tanggal kedaluwarsa/i))
      fireEvent.change(screen.getByLabelText(/Berlaku hingga akhir hari/i), {
        target: { value: '2028-12-31' },
      })
      fireEvent.click(screen.getByLabelText(/penerima sertifikat telah diberi tahu/i))

      fireEvent.click(screen.getByRole('button', { name: /Terbitkan Sertifikat On-Chain/i }))

      await waitFor(() => {
        expect(screen.getByTestId('issue-success-panel')).toBeInTheDocument()
      })

      expect(walletGateway.issueCertificate).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientName: 'Siti Rahmawati',
          issuerName: 'Akademi Kriptografi Nusantara',
          courseTitle: 'Bootcamp Smart Contract Security 2026',
          expiresAt: Math.floor(new Date(2028, 11, 31, 23, 59, 59, 0).getTime() / 1000),
        }),
        expect.objectContaining({ onProgress: expect.any(Function) }),
      )

      expect(screen.getByText('Certificate ID #42')).toBeInTheDocument()
      expect(screen.getByText('https://certiproof.example/verify?id=42')).toBeInTheDocument()
      expect(screen.getByTestId('qr-quiet-zone')).toBeInTheDocument()
      expect(screen.getByText(SAMPLE_TX_HASH)).toBeInTheDocument()
      expect(screen.getByRole('link', { name: /Block Explorer/i })).toHaveAttribute(
        'href',
        `https://sepolia.etherscan.io/tx/${SAMPLE_TX_HASH}`,
      )

      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: gatewayKeys.verifyById(TEST_CONFIG.chainId, PROXY_ADDRESS, 42n),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: gatewayKeys.logsRoot(TEST_CONFIG.chainId, PROXY_ADDRESS, ISSUER_ADDRESS),
      })
    })

    it('preserves user inputs on wallet rejection and recovers cleanly on retry', async () => {
      const publicGateway = createMockPublicGateway()
      const issueCertificate = vi
        .fn()
        .mockRejectedValueOnce(
          new GatewayError('USER_REJECTED', 'Transaksi dibatalkan melalui Wallet.'),
        )
        .mockResolvedValueOnce({
          certificateId: 43n,
          txHash: SAMPLE_TX_HASH,
          blockNumber: 9002n,
        } satisfies IssueCertificateResult)

      renderWithQuery(
        <IssueCertificateForm
          publicGateway={publicGateway}
          walletGateway={createMockWalletGateway({ issueCertificate })}
          config={TEST_CONFIG}
          issuerAddress={ISSUER_ADDRESS}
          baseOrigin="https://certiproof.example"
        />,
      )

      selectCertificateFile(createValidPdfFile())
      await waitFor(() => {
        expect(screen.getByText(/Hash unik — siap didaftarkan/i)).toBeInTheDocument()
      })

      fillRequiredMetadata()
      fireEvent.click(screen.getByLabelText(/penerima sertifikat telah diberi tahu/i))
      fireEvent.click(screen.getByRole('button', { name: /Terbitkan Sertifikat On-Chain/i }))

      await waitFor(() => {
        expect(screen.getByText(/Penerbitan Sertifikat Gagal/i)).toBeInTheDocument()
      })

      // Non-destructive error state retains metadata inputs.
      expect(screen.getByLabelText(/Nama Penerima/i)).toHaveValue('Siti Rahmawati')
      expect(screen.getByLabelText(/Judul Program/i)).toHaveValue(
        'Bootcamp Smart Contract Security 2026',
      )

      fireEvent.click(screen.getByRole('button', { name: /Coba Terbitkan Lagi/i }))

      await waitFor(() => {
        expect(screen.getByTestId('issue-success-panel')).toBeInTheDocument()
      })
      expect(screen.getByText('Certificate ID #43')).toBeInTheDocument()
    })
  })
})

const HASH_1 = '0x1111111111111111111111111111111111111111111111111111111111111111' as Hex
const HASH_2 = '0x2222222222222222222222222222222222222222222222222222222222222222' as Hex
const HASH_3 = '0x3333333333333333333333333333333333333333333333333333333333333333' as Hex
const REVOKE_TX_HASH = '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc' as Hex

function buildSampleHistoryFixtures() {
  const issuedLogs: CertificateIssuedEvent[] = [
    {
      certificateId: 10n,
      documentHash: HASH_1,
      issuer: ISSUER_ADDRESS,
      recipientName: 'Ayu Lestari',
      courseTitle: 'ZK Proof Workshop',
      issuerName: 'Akademi Kriptografi',
      issuedAt: 1_760_000_000,
      expiresAt: 0,
      blockNumber: 500n,
      logIndex: 0,
      txHash: SAMPLE_TX_HASH,
    },
    {
      certificateId: 9n,
      documentHash: HASH_2,
      issuer: ISSUER_ADDRESS,
      recipientName: 'Bima Pratama',
      courseTitle: 'Solidity Audit Dasar',
      issuerName: 'Akademi Kriptografi',
      issuedAt: 1_750_000_000,
      expiresAt: 1_755_000_000,
      blockNumber: 450n,
      logIndex: 0,
      txHash: SAMPLE_TX_HASH,
    },
    {
      certificateId: 8n,
      documentHash: HASH_3,
      issuer: ISSUER_ADDRESS,
      recipientName: 'Citra Dewi',
      courseTitle: 'Foundry Testing Lab',
      issuerName: 'Akademi Kriptografi',
      issuedAt: 1_740_000_000,
      expiresAt: 0,
      blockNumber: 400n,
      logIndex: 0,
      txHash: SAMPLE_TX_HASH,
    },
  ]

  const revokedLogs: CertificateRevokedEvent[] = [
    {
      certificateId: 8n,
      revokedBy: ISSUER_ADDRESS,
      revokedAt: 1_741_000_000,
      reason: 'Kesalahan penulisan gelar',
      blockNumber: 410n,
      logIndex: 0,
      txHash: REVOKE_TX_HASH,
    },
  ]

  const verifications = [
    {
      status: 'VALID' as const,
      certificate: {
        certificateId: 10n,
        documentHash: HASH_1,
        issuer: ISSUER_ADDRESS,
        issuedAt: 1_760_000_000,
        revoked: false,
        expiresAt: 0,
        revokedAt: 0,
        issuerName: 'Akademi Kriptografi',
        recipientName: 'Ayu Lestari',
        courseTitle: 'ZK Proof Workshop',
        revocationReason: '',
      },
    },
    {
      status: 'EXPIRED' as const,
      certificate: {
        certificateId: 9n,
        documentHash: HASH_2,
        issuer: ISSUER_ADDRESS,
        issuedAt: 1_750_000_000,
        revoked: false,
        expiresAt: 1_755_000_000,
        revokedAt: 0,
        issuerName: 'Akademi Kriptografi',
        recipientName: 'Bima Pratama',
        courseTitle: 'Solidity Audit Dasar',
        revocationReason: '',
      },
    },
    {
      status: 'REVOKED' as const,
      certificate: {
        certificateId: 8n,
        documentHash: HASH_3,
        issuer: ISSUER_ADDRESS,
        issuedAt: 1_740_000_000,
        revoked: true,
        expiresAt: 0,
        revokedAt: 1_741_000_000,
        issuerName: 'Akademi Kriptografi',
        recipientName: 'Citra Dewi',
        courseTitle: 'Foundry Testing Lab',
        revocationReason: 'Kesalahan penulisan gelar',
      },
    },
  ]

  return { issuedLogs, revokedLogs, verifications }
}

describe('T029 Issuer History & Revocation Dialog', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    resetGatewayConfigCache()
  })

  it('validates revocation reason length against 1..256 UTF-8 bytes', () => {
    expect(validateRevocationReason('   ').ok).toBe(false)
    expect(validateRevocationReason('a'.repeat(257)).ok).toBe(false)
    expect(validateRevocationReason('🔥'.repeat(65)).ok).toBe(false)

    const valid = validateRevocationReason('  Salah input nama peserta  ')
    expect(valid).toEqual({ ok: true, sanitized: 'Salah input nama peserta' })
  })

  it('loads issuer logs and batch statuses, supports status/search filtering, and keeps REVOKED disabled', async () => {
    const { issuedLogs, revokedLogs, verifications } = buildSampleHistoryFixtures()
    const publicGateway = createMockPublicGateway({
      getCertificateIssuedLogs: vi.fn().mockResolvedValue(issuedLogs),
      getCertificateRevokedLogs: vi.fn().mockResolvedValue(revokedLogs),
      batchVerifyByIds: vi.fn().mockResolvedValue(verifications),
    })

    renderWithQuery(
      <IssuerHistoryTable
        issuerAddress={ISSUER_ADDRESS}
        publicGateway={publicGateway}
        walletGateway={createMockWalletGateway()}
        config={TEST_CONFIG}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('history-row-10')).toBeInTheDocument()
    })

    expect(publicGateway.getCertificateIssuedLogs).toHaveBeenCalledWith(
      expect.objectContaining({ issuer: ISSUER_ADDRESS }),
    )
    expect(publicGateway.batchVerifyByIds).toHaveBeenCalledWith(
      [10n, 9n, 8n],
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )

    // Desktop table & mobile cards both render; verify statuses & revoked button state.
    const row10 = screen.getByTestId('history-row-10')
    const row9 = screen.getByTestId('history-row-9')
    const row8 = screen.getByTestId('history-row-8')

    expect(within(row10).getByText('VALID')).toBeInTheDocument()
    expect(within(row10).getByRole('button', { name: 'Cabut' })).toBeEnabled()
    expect(within(row9).getByText('EXPIRED')).toBeInTheDocument()
    expect(within(row9).getByRole('button', { name: 'Cabut' })).toBeEnabled()
    expect(within(row8).getByText('REVOKED')).toBeInTheDocument()
    expect(within(row8).getByText(/Kesalahan penulisan gelar/)).toBeInTheDocument()
    expect(within(row8).getByRole('button', { name: 'Sudah Dicabut' })).toBeDisabled()

    // Filter by EXPIRED
    fireEvent.click(screen.getByRole('button', { name: /EXPIRED/i }))
    expect(screen.queryByTestId('history-row-10')).not.toBeInTheDocument()
    expect(screen.getByTestId('history-row-9')).toBeInTheDocument()

    // Search miss shows filtered empty state with reset action
    fireEvent.change(screen.getByLabelText(/Cari riwayat sertifikat/i), {
      target: { value: 'tidak-ada' },
    })
    expect(screen.getByTestId('history-filtered-empty')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Reset Filter/i }))
    expect(screen.getByTestId('history-row-10')).toBeInTheDocument()

    expect(filterCertificateHistory([], 'ALL', '')).toEqual([])
  })

  it('renders empty and error states with manual retry', async () => {
    const rpcErr = new GatewayError('RPC_NETWORK_ERROR', 'RPC timeout sementara.')
    const getCertificateIssuedLogs = vi
      .fn()
      .mockRejectedValueOnce(rpcErr)
      .mockRejectedValueOnce(rpcErr)
      .mockRejectedValueOnce(rpcErr)
      .mockResolvedValueOnce([])

    const publicGateway = createMockPublicGateway({
      getCertificateIssuedLogs,
      getCertificateRevokedLogs: vi.fn().mockResolvedValue([]),
    })

    renderWithQuery(
      <IssuerHistoryTable
        issuerAddress={ISSUER_ADDRESS}
        publicGateway={publicGateway}
        walletGateway={createMockWalletGateway()}
        config={TEST_CONFIG}
      />,
    )

    await waitFor(() => {
      expect(screen.getByText(/Gagal Membaca Riwayat Sertifikat/i)).toBeInTheDocument()
    })

    fireEvent.click(screen.getByRole('button', { name: /Coba Muat Ulang/i }))

    await waitFor(() => {
      expect(screen.getByTestId('history-empty-state')).toBeInTheDocument()
    })
  })

  it('executes revokeCertificate from dialog, retains input on error, invalidates caches, and shows Explorer link', async () => {
    const queryClient = createTestQueryClient()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const { issuedLogs, revokedLogs, verifications } = buildSampleHistoryFixtures()

    const publicGateway = createMockPublicGateway({
      getCertificateIssuedLogs: vi.fn().mockResolvedValue(issuedLogs),
      getCertificateRevokedLogs: vi.fn().mockResolvedValue(revokedLogs),
      batchVerifyByIds: vi.fn().mockResolvedValue(verifications),
    })

    const revokeCertificate = vi
      .fn()
      .mockRejectedValueOnce(new GatewayError('USER_REJECTED', 'Transaksi dibatalkan pengguna.'))
      .mockResolvedValueOnce({
        txHash: REVOKE_TX_HASH,
        blockNumber: 777n,
      } satisfies TxExecutionResult)

    renderWithQuery(
      <IssuerHistoryTable
        issuerAddress={ISSUER_ADDRESS}
        publicGateway={publicGateway}
        walletGateway={createMockWalletGateway({ revokeCertificate })}
        config={TEST_CONFIG}
      />,
      queryClient,
    )

    await waitFor(() => {
      expect(screen.getByTestId('history-row-9')).toBeInTheDocument()
    })

    // EXPIRED certificates remain revocable per PRD.
    fireEvent.click(
      within(screen.getByTestId('history-row-9')).getByRole('button', { name: 'Cabut' }),
    )

    const dialog = await screen.findByTestId('revoke-certificate-dialog')
    expect(within(dialog).getByText('Bima Pratama')).toBeInTheDocument()

    // Empty reason blocked before wallet call
    fireEvent.click(within(dialog).getByRole('button', { name: /Cabut Sertifikat Permanen/i }))
    expect(within(dialog).getByText(/Alasan pencabutan wajib diisi/i)).toBeInTheDocument()
    expect(revokeCertificate).not.toHaveBeenCalled()

    // Enter reason and trigger wallet rejection
    fireEvent.change(within(dialog).getByLabelText(/Alasan Pencabutan/i), {
      target: { value: 'Revisi dokumen peserta' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /Cabut Sertifikat Permanen/i }))

    await waitFor(() => {
      expect(within(dialog).getByText(/Pencabutan Sertifikat Gagal/i)).toBeInTheDocument()
    })
    expect(within(dialog).getByLabelText(/Alasan Pencabutan/i)).toHaveValue(
      'Revisi dokumen peserta',
    )

    // Retry succeeds and shows txHash + Explorer link
    fireEvent.click(within(dialog).getByRole('button', { name: /Coba Cabut Lagi/i }))

    await waitFor(() => {
      expect(within(dialog).getByTestId('revoke-success-state')).toBeInTheDocument()
    })

    expect(revokeCertificate).toHaveBeenLastCalledWith(9n, 'Revisi dokumen peserta')
    expect(within(dialog).getByText(REVOKE_TX_HASH)).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: /Lihat di Block Explorer/i })).toHaveAttribute(
      'href',
      `https://sepolia.etherscan.io/tx/${REVOKE_TX_HASH}`,
    )

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gatewayKeys.verifyById(TEST_CONFIG.chainId, PROXY_ADDRESS, 9n),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gatewayKeys.verifyByHash(TEST_CONFIG.chainId, PROXY_ADDRESS, HASH_2),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: gatewayKeys.logsRoot(TEST_CONFIG.chainId, PROXY_ADDRESS, ISSUER_ADDRESS),
    })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Tutup' }))
    await waitFor(() => {
      expect(screen.queryByTestId('revoke-certificate-dialog')).not.toBeInTheDocument()
    })
  })
})
