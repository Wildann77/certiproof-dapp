import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  PublicVerifyPage,
  type VerifySearch,
  validateVerifySearch,
} from '@/features/verify/PublicVerifyPage'
import {
  parseCertificateIdInput,
  VERIFY_STALE_TIME_MS,
  type VerifyGatewayConfig,
  verifyByHashQueryOptions,
  verifyByIdQueryOptions,
} from '@/features/verify/useVerifyCertificate'
import { VerificationWorkbench } from '@/features/verify/VerificationWorkbench'
import {
  type Address,
  type CertificateRecord,
  GatewayError,
  gatewayKeys,
  type PublicGatewayPort,
  resetGatewayConfigCache,
  shouldRetryGatewayQuery,
  type VerificationResult,
} from '@/lib/gateway'
import * as publicGatewayModule from '@/lib/gateway/public'
import { routeTree } from '@/routeTree.gen'

const TEST_CONFIG: VerifyGatewayConfig = {
  chainId: 11155111,
  contractAddress: '0x2222222222222222222222222222222222222222' as Address,
  explorerUrl: 'https://sepolia.etherscan.io',
}

const ISSUER_ADDRESS = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const SAMPLE_HASH = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' as const
const SAMPLE_ISSUED_TX =
  '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' as const
const SAMPLE_REVOKED_TX =
  '0xcccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc' as const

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

function renderWithQueryClient(ui: ReactNode, queryClient = createTestQueryClient()) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

function createSampleRecord(overrides: Partial<CertificateRecord> = {}): CertificateRecord {
  return {
    certificateId: 1n,
    documentHash: SAMPLE_HASH,
    issuer: ISSUER_ADDRESS,
    issuedAt: 1_760_000_000,
    revoked: false,
    expiresAt: 0,
    revokedAt: 0,
    issuerName: 'Akademi Kriptografi Nusantara',
    recipientName: 'Siti Rahmawati',
    courseTitle: 'Bootcamp Smart Contract Security',
    revocationReason: '',
    ...overrides,
  }
}

function createMockGateway(overrides: Partial<PublicGatewayPort> = {}): PublicGatewayPort {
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

function createValidPdfFile(name = 'ijazah.pdf', body = '%PDF-1.7\nCertiProof Sample'): File {
  const bytes = new TextEncoder().encode(body)
  const file = new File([bytes], name, { type: 'application/pdf' })
  Object.defineProperty(file, 'arrayBuffer', {
    configurable: true,
    value: () =>
      Promise.resolve(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
  })
  return file
}

function activateTab(tab: HTMLElement) {
  fireEvent.mouseDown(tab, { button: 0 })
  fireEvent.click(tab)
}

describe('T023 & T024 Public Verification Domain & Workbench', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    resetGatewayConfigCache()
  })

  describe('parseCertificateIdInput', () => {
    it('accepts numeric strings, #prefixed IDs, and verification URLs', () => {
      expect(parseCertificateIdInput('1')).toEqual({ ok: true, certificateId: 1n })
      expect(parseCertificateIdInput('  42 ')).toEqual({ ok: true, certificateId: 42n })
      expect(parseCertificateIdInput('#7')).toEqual({ ok: true, certificateId: 7n })
      expect(parseCertificateIdInput('https://certiproof.app/verify?id=15')).toEqual({
        ok: true,
        certificateId: 15n,
      })
      expect(parseCertificateIdInput('/verify?id=99')).toEqual({ ok: true, certificateId: 99n })
    })

    it('rejects empty, zero, negative, or non-numeric inputs', () => {
      expect(parseCertificateIdInput('')).toMatchObject({ ok: false })
      expect(parseCertificateIdInput('0')).toMatchObject({ ok: false })
      expect(parseCertificateIdInput('-3')).toMatchObject({ ok: false })
      expect(parseCertificateIdInput('abc')).toMatchObject({ ok: false })
      expect(parseCertificateIdInput('#0')).toMatchObject({ ok: false })
    })
  })

  describe('Query Options', () => {
    it('configures gatewayKeys, 30s staleTime, selective retry, and AbortSignal forwarding', async () => {
      const gateway = createMockGateway()
      const hashOpts = verifyByHashQueryOptions({
        documentHash: SAMPLE_HASH,
        gateway,
        config: TEST_CONFIG,
      })
      const idOpts = verifyByIdQueryOptions({
        certificateId: 12n,
        gateway,
        config: TEST_CONFIG,
      })

      expect(hashOpts.queryKey).toEqual(
        gatewayKeys.verifyByHash(TEST_CONFIG.chainId, TEST_CONFIG.contractAddress, SAMPLE_HASH),
      )
      expect(idOpts.queryKey).toEqual(
        gatewayKeys.verifyById(TEST_CONFIG.chainId, TEST_CONFIG.contractAddress, 12n),
      )
      expect(hashOpts.staleTime).toBe(VERIFY_STALE_TIME_MS)
      expect(idOpts.staleTime).toBe(VERIFY_STALE_TIME_MS)
      expect(hashOpts.retry).toBe(shouldRetryGatewayQuery)

      const controller = new AbortController()
      await hashOpts.queryFn?.({
        client: createTestQueryClient(),
        queryKey: hashOpts.queryKey,
        signal: controller.signal,
        meta: undefined,
      })
      expect(gateway.verifyByHash).toHaveBeenCalledWith(SAMPLE_HASH, {
        signal: controller.signal,
      })
    })
  })

  describe('VerificationWorkbench — File & ID/QR Flows', () => {
    it('separates hashing-local vs rpc-loading phases and displays VALID file result', async () => {
      let resolveRpc: (value: VerificationResult) => void = () => {}
      const rpcPromise = new Promise<VerificationResult>((resolve) => {
        resolveRpc = resolve
      })

      const gateway = createMockGateway({
        verifyByHash: vi.fn().mockReturnValue(rpcPromise),
      })

      const { container } = renderWithQueryClient(
        <VerificationWorkbench gateway={gateway} config={TEST_CONFIG} />,
      )

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = createValidPdfFile()

      await act(async () => {
        fireEvent.change(input, { target: { files: [file] } })
      })

      await waitFor(() => {
        expect(screen.getByText('Memeriksa catatan di blockchain...')).toBeInTheDocument()
        expect(gateway.verifyByHash).toHaveBeenCalledTimes(1)
      })
      expect(gateway.getCertificateIssuedLogs).not.toHaveBeenCalled()

      await act(async () => {
        resolveRpc({
          status: 'VALID',
          certificate: createSampleRecord(),
        })
      })

      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'VALID')
      })

      expect(screen.getByText('Bootcamp Smart Contract Security')).toBeInTheDocument()
      expect(screen.getByText('Siti Rahmawati')).toBeInTheDocument()
      expect(screen.getByText('Akademi Kriptografi Nusantara')).toBeInTheDocument()
      expect(screen.getByText(/Hash SHA-256 file Anda identik byte-demi-byte/i)).toBeInTheDocument()
      expect(screen.getByRole('link', { name: /lihat kontrak/i })).toHaveAttribute(
        'href',
        `https://sepolia.etherscan.io/address/${TEST_CONFIG.contractAddress}`,
      )
    })

    it('rejects unsupported file locally without calling gateway RPC', async () => {
      const gateway = createMockGateway()
      const { container } = renderWithQueryClient(
        <VerificationWorkbench gateway={gateway} config={TEST_CONFIG} />,
      )

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const badFile = new File(['hello'], 'script.txt', { type: 'text/plain' })

      await act(async () => {
        fireEvent.change(input, { target: { files: [badFile] } })
      })

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/format file tidak didukung/i)
      })
      expect(gateway.verifyByHash).not.toHaveBeenCalled()
    })

    it('auto-runs ID verification from initialCertificateId, shows REVOKED details, and loads TX logs on demand', async () => {
      const revokedCert = createSampleRecord({
        certificateId: 2n,
        revoked: true,
        revokedAt: 1_760_100_000,
        revocationReason: 'Kesalahan penulisan nama penerima',
      })

      const gateway = createMockGateway({
        verifyById: vi.fn().mockResolvedValue({
          status: 'REVOKED',
          certificate: revokedCert,
        }),
        getCertificateIssuedLogs: vi.fn().mockResolvedValue([
          {
            certificateId: 2n,
            documentHash: SAMPLE_HASH,
            issuer: ISSUER_ADDRESS,
            recipientName: revokedCert.recipientName,
            courseTitle: revokedCert.courseTitle,
            issuerName: revokedCert.issuerName,
            issuedAt: revokedCert.issuedAt,
            expiresAt: 0,
            blockNumber: 55001n,
            logIndex: 0,
            txHash: SAMPLE_ISSUED_TX,
          },
        ]),
        getCertificateRevokedLogs: vi.fn().mockResolvedValue([
          {
            certificateId: 2n,
            revokedBy: ISSUER_ADDRESS,
            revokedAt: revokedCert.revokedAt,
            reason: revokedCert.revocationReason,
            blockNumber: 55040n,
            logIndex: 1,
            txHash: SAMPLE_REVOKED_TX,
          },
        ]),
      })

      renderWithQueryClient(
        <VerificationWorkbench initialCertificateId="2" gateway={gateway} config={TEST_CONFIG} />,
      )

      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'REVOKED')
      })

      expect(screen.getByText('Sertifikat Telah Dicabut')).toBeInTheDocument()
      expect(screen.getByText('Kesalahan penulisan nama penerima')).toBeInTheDocument()
      expect(screen.getByText(/tidak memvalidasi kecocokan byte file fisik/i)).toBeInTheDocument()
      expect(gateway.getCertificateIssuedLogs).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: /cari bukti tx/i }))

      await waitFor(() => {
        expect(screen.getByText('55001')).toBeInTheDocument()
      })
      expect(screen.getByText(SAMPLE_ISSUED_TX)).toBeInTheDocument()
      expect(screen.getByText(SAMPLE_REVOKED_TX)).toBeInTheDocument()
      expect(gateway.getCertificateIssuedLogs).toHaveBeenCalledWith({
        certificateId: 2n,
        signal: expect.any(AbortSignal),
      })
      expect(gateway.getCertificateRevokedLogs).toHaveBeenCalledWith({
        certificateId: 2n,
        signal: expect.any(AbortSignal),
      })
    })

    it('renders EXPIRED and NOT_FOUND states with ProofInspector and interpretation notes', async () => {
      const gateway = createMockGateway({
        verifyById: vi
          .fn()
          .mockResolvedValueOnce({
            status: 'EXPIRED',
            certificate: createSampleRecord({
              certificateId: 3n,
              expiresAt: 1_760_200_000,
            }),
          })
          .mockResolvedValueOnce({
            status: 'NOT_FOUND',
            certificate: null,
          }),
      })

      renderWithQueryClient(
        <VerificationWorkbench initialTab="id" gateway={gateway} config={TEST_CONFIG} />,
      )

      const idInput = screen.getByLabelText('Certificate ID')
      fireEvent.change(idInput, { target: { value: '#3' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))

      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'EXPIRED')
      })
      expect(screen.getByText(/masa berlakunya telah berakhir/i)).toBeInTheDocument()

      fireEvent.change(idInput, { target: { value: '999' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))

      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute(
          'data-status',
          'NOT_FOUND',
        )
      })
      expect(screen.getByText('Catatan Sertifikat Tidak Ditemukan')).toBeInTheDocument()
      expect(screen.getByText(/tidak secara otomatis berarti pemalsuan/i)).toBeInTheDocument()
      expect(screen.getByText('#999')).toBeInTheDocument()
      expect(screen.getByText(TEST_CONFIG.contractAddress)).toBeInTheDocument()
    })

    it('recovers from RPC errors with Coba Lagi while keeping ID input, and handles invalid local IDs', async () => {
      const rpcError = new GatewayError(
        'RPC_NETWORK_ERROR',
        'Koneksi ke node RPC blockchain gagal.',
      )
      const gateway = createMockGateway({
        verifyById: vi
          .fn()
          .mockRejectedValueOnce(rpcError)
          .mockRejectedValueOnce(rpcError)
          .mockRejectedValueOnce(rpcError)
          .mockResolvedValueOnce({
            status: 'VALID',
            certificate: createSampleRecord({ certificateId: 10n }),
          }),
      })

      renderWithQueryClient(
        <VerificationWorkbench initialTab="id" gateway={gateway} config={TEST_CONFIG} />,
      )

      const idInput = screen.getByLabelText('Certificate ID') as HTMLInputElement
      fireEvent.change(idInput, { target: { value: '0' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))

      expect(screen.getByRole('alert')).toHaveTextContent(/bernilai minimal 1/i)
      expect(gateway.verifyById).not.toHaveBeenCalled()

      fireEvent.change(idInput, { target: { value: '10' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Koneksi ke node RPC blockchain gagal.')
      })
      expect(idInput.value).toBe('10')

      fireEvent.click(screen.getByRole('button', { name: /coba lagi/i }))

      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'VALID')
      })
    })

    it('surfaces CONFIG_INVALID gracefully in ErrorBanner without crashing when env is missing', () => {
      resetGatewayConfigCache()
      renderWithQueryClient(<VerificationWorkbench />)

      expect(screen.getByRole('alert')).toHaveTextContent(/VITE_CHAIN_ID|wajib diisi/i)
    })
  })

  describe('T025 Public Routes (/ & /verify) & URL Search State', () => {
    it('validates ?id and ?tab query params while preserving malformed IDs for inline feedback', () => {
      expect(validateVerifySearch({ id: 42 })).toEqual({ id: '42' })
      expect(validateVerifySearch({ id: '  #15 ', tab: 'id' })).toEqual({ id: '#15', tab: 'id' })
      expect(validateVerifySearch({ id: 'abc' })).toEqual({ id: 'abc' })
      expect(validateVerifySearch({ id: '0' })).toEqual({ id: '0' })
      expect(validateVerifySearch({ id: '   ', tab: 'admin' })).toEqual({})
      expect(validateVerifySearch({ id: null, tab: 'file' })).toEqual({ tab: 'file' })
    })

    it('renders /verify?id=2 via TanStack Router without Wallet CTA and auto-verifies certificate', async () => {
      const validCert = createSampleRecord({ certificateId: 2n })
      const gateway = createMockGateway({
        verifyById: vi.fn().mockResolvedValue({
          status: 'VALID',
          certificate: validCert,
        }),
      })

      vi.spyOn(publicGatewayModule, 'getGatewayConfig').mockReturnValue({
        ...TEST_CONFIG,
        rpcUrl: 'http://127.0.0.1:8545',
        deployBlock: 0n,
        logChunkSize: 5000,
      })
      vi.spyOn(publicGatewayModule, 'getPublicGateway').mockReturnValue(gateway)

      const queryClient = createTestQueryClient()
      vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
      const history = createMemoryHistory({ initialEntries: ['/verify?id=2'] })
      const router = createRouter({
        routeTree,
        context: { queryClient },
        history,
      })

      render(
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      )

      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'VALID')
      })

      expect(screen.getAllByText('Sepolia · 11155111').length).toBeGreaterThan(0)
      expect(screen.queryByRole('button', { name: /wallet/i })).not.toBeInTheDocument()
      expect(gateway.verifyById).toHaveBeenCalledWith(2n, { signal: expect.any(AbortSignal) })

      const idInput = screen.getByLabelText('Certificate ID') as HTMLInputElement
      fireEvent.change(idInput, { target: { value: '7' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))

      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/verify')
        expect(router.state.location.search).toEqual({ tab: 'id', id: '7' })
      })

      fireEvent.click(screen.getByRole('button', { name: /reset/i }))
      await waitFor(() => {
        expect(router.state.location.search).toEqual({ tab: 'id' })
      })
    })

    it('renders / with malformed ?id=abc inline error and syncs URL search on tab switch', async () => {
      const gateway = createMockGateway()
      vi.spyOn(publicGatewayModule, 'getGatewayConfig').mockReturnValue({
        chainId: 31337,
        rpcUrl: 'http://127.0.0.1:8545',
        contractAddress: TEST_CONFIG.contractAddress,
        deployBlock: 0n,
        logChunkSize: 5000,
      })
      vi.spyOn(publicGatewayModule, 'getPublicGateway').mockReturnValue(gateway)

      const queryClient = createTestQueryClient()
      const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
      const history = createMemoryHistory({ initialEntries: ['/?id=abc'] })
      const router = createRouter({
        routeTree,
        context: { queryClient },
        history,
      })

      render(
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>,
      )

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(/angka bulat positif/i)
      })
      expect((screen.getByLabelText('Certificate ID') as HTMLInputElement).value).toBe('abc')
      expect(screen.getAllByText('Anvil · 31337').length).toBeGreaterThan(0)
      expect(gateway.verifyById).not.toHaveBeenCalled()

      scrollSpy.mockClear()
      activateTab(screen.getByRole('tab', { name: /file sertifikat/i }))
      await waitFor(() => {
        expect(router.state.location.search).toEqual({ id: 'abc', tab: 'file' })
      })
      expect(scrollSpy).not.toHaveBeenCalled()
    })

    it('covers 4 UI phases (hashing-local, rpc-loading, error, success) and all 4 statuses on PublicVerifyPage', async () => {
      let resolveHashRpc: (value: VerificationResult) => void = () => {}
      const pendingHashRpc = new Promise<VerificationResult>((resolve) => {
        resolveHashRpc = resolve
      })

      const gateway = createMockGateway({
        verifyByHash: vi.fn().mockReturnValueOnce(pendingHashRpc),
        verifyById: vi
          .fn()
          .mockRejectedValueOnce(new GatewayError('RPC_NETWORK_ERROR', 'RPC sementara putus.'))
          .mockRejectedValueOnce(new GatewayError('RPC_NETWORK_ERROR', 'RPC sementara putus.'))
          .mockRejectedValueOnce(new GatewayError('RPC_NETWORK_ERROR', 'RPC sementara putus.'))
          .mockResolvedValueOnce({
            status: 'REVOKED',
            certificate: createSampleRecord({
              certificateId: 2n,
              revoked: true,
              revokedAt: 1_760_100_000,
              revocationReason: 'Revisi data peserta',
            }),
          })
          .mockResolvedValueOnce({
            status: 'EXPIRED',
            certificate: createSampleRecord({ certificateId: 3n, expiresAt: 1_760_200_000 }),
          })
          .mockResolvedValueOnce({
            status: 'NOT_FOUND',
            certificate: null,
          }),
      })

      let currentSearch: VerifySearch = {}
      const onSearchChange = (updater: (prev: VerifySearch) => VerifySearch) => {
        currentSearch = updater(currentSearch)
      }

      const { container } = renderWithQueryClient(
        <PublicVerifyPage
          search={currentSearch}
          onSearchChange={onSearchChange}
          gateway={gateway}
          config={TEST_CONFIG}
        />,
      )

      // 1. Local hash + rpc-loading -> VALID success
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      await act(async () => {
        fireEvent.change(input, { target: { files: [createValidPdfFile()] } })
      })
      await waitFor(() => {
        expect(screen.getByText('Memeriksa catatan di blockchain...')).toBeInTheDocument()
      })
      await act(async () => {
        resolveHashRpc({ status: 'VALID', certificate: createSampleRecord() })
      })
      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'VALID')
      })

      // 2. Switch to ID tab -> RPC error -> retry -> REVOKED
      activateTab(screen.getByRole('tab', { name: /certificate id & scan qr/i }))
      const idInput = screen.getByLabelText('Certificate ID')
      fireEvent.change(idInput, { target: { value: '2' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('RPC sementara putus.')
      })

      fireEvent.click(screen.getByRole('button', { name: /coba lagi/i }))
      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'REVOKED')
      })
      expect(screen.getByText('Revisi data peserta')).toBeInTheDocument()

      // 3. EXPIRED & NOT_FOUND
      fireEvent.change(idInput, { target: { value: '3' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))
      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute('data-status', 'EXPIRED')
      })

      fireEvent.change(idInput, { target: { value: '404' } })
      fireEvent.click(screen.getByRole('button', { name: /periksa sertifikat/i }))
      await waitFor(() => {
        expect(screen.getByTestId('verification-result')).toHaveAttribute(
          'data-status',
          'NOT_FOUND',
        )
      })
    })

    it('renders Cryptographic Dark/Light bands, live registry stats, Solidity copy, and Sample Demo flow', async () => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockResolvedValue(undefined) },
      })

      const gateway = createMockGateway({
        getTotalCertificates: vi.fn().mockResolvedValue(7n),
        getBlockNumber: vi.fn().mockResolvedValue(42_000n),
      })

      renderWithQueryClient(<PublicVerifyPage search={{}} gateway={gateway} config={TEST_CONFIG} />)

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        /buktikan keaslian sertifikat secara instan/i,
      )
      expect(document.getElementById('workbench')).toBeInTheDocument()
      expect(document.getElementById('cara-kerja')).toBeInTheDocument()
      expect(document.getElementById('arsitektur')).toBeInTheDocument()
      expect(document.getElementById('keamanan')).toBeInTheDocument()
      expect(screen.getByTestId('theme-toggle')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /wallet/i })).not.toBeInTheDocument()

      await waitFor(() => {
        expect(screen.getByText(/Tercatat On-Chain: 7 Sertifikat/i)).toBeInTheDocument()
      })
      expect(screen.getAllByText('Block #42,000').length).toBeGreaterThan(0)

      fireEvent.click(screen.getByRole('button', { name: /salin kode/i }))
      await waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalled()
        expect(screen.getByRole('button', { name: /tersalin/i })).toBeInTheDocument()
      })

      fireEvent.click(screen.getByRole('button', { name: /uji sampel/i }))
      await waitFor(() => {
        expect(screen.getByTestId('demo-simulation-banner')).toBeInTheDocument()
      })
      expect(screen.getByText(/Simulasi Demo \(Non-Chain\)/i)).toBeInTheDocument()
    })
  })
})
