import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminAuditTable } from '@/features/admin/AdminAuditTable'
import { AdminWorkspace } from '@/features/admin/AdminWorkspace'
import { ManageIssuersPanel } from '@/features/admin/ManageIssuersPanel'
import { OwnershipTransferPanel } from '@/features/admin/OwnershipTransferPanel'
import {
  type AdminGatewayConfig,
  deriveActiveIssuers,
  validateGrantIssuerAddress,
} from '@/features/admin/useAdminIssuers'
import { validateNewOwnerAddress } from '@/features/admin/useAdminOwnership'
import {
  type Address,
  type CertificateIssuedEvent,
  type CertificateRevokedEvent,
  type ContractUpgradedEvent,
  GatewayError,
  gatewayKeys,
  type Hex,
  type IssuerRoleEvent,
  type PublicGatewayPort,
  type RoleStatus,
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
const OWNER_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' as Address
const ISSUER_1 = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const ISSUER_2 = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC' as Address
const PENDING_OWNER = '0x90F79bf6EB2c4f870365E785982E1f101E93b906' as Address
const V2_IMPL = '0x9999999999999999999999999999999999999999' as Address
const TX_HASH_1 = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' as Hex
const TX_HASH_2 = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' as Hex
const CERT_HASH_1 = '0x1111111111111111111111111111111111111111111111111111111111111111' as Hex

const TEST_CONFIG: AdminGatewayConfig = {
  chainId: 11155111,
  contractAddress: PROXY_ADDRESS,
  explorerUrl: 'https://sepolia.etherscan.io',
}

const OWNER_ROLE_STATUS: RoleStatus = {
  address: OWNER_ADDRESS,
  owner: OWNER_ADDRESS,
  pendingOwner: null,
  isOwner: true,
  isPendingOwner: false,
  isIssuer: false,
}

const PENDING_OWNER_ROLE_STATUS: RoleStatus = {
  address: PENDING_OWNER,
  owner: OWNER_ADDRESS,
  pendingOwner: PENDING_OWNER,
  isOwner: false,
  isPendingOwner: true,
  isIssuer: false,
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
    issueCertificate: vi.fn(),
    revokeCertificate: vi.fn().mockResolvedValue({
      txHash: TX_HASH_2,
      blockNumber: 888n,
    } satisfies TxExecutionResult),
    grantIssuer: vi.fn().mockResolvedValue({
      txHash: TX_HASH_1,
      blockNumber: 555n,
    } satisfies TxExecutionResult),
    revokeIssuer: vi.fn().mockResolvedValue({
      txHash: TX_HASH_2,
      blockNumber: 556n,
    } satisfies TxExecutionResult),
    transferOwnership: vi.fn().mockResolvedValue({
      txHash: TX_HASH_1,
      blockNumber: 600n,
    } satisfies TxExecutionResult),
    acceptOwnership: vi.fn().mockResolvedValue({
      txHash: TX_HASH_2,
      blockNumber: 605n,
    } satisfies TxExecutionResult),
    ...overrides,
  }
}

describe('T030 Super Admin Domain & UI Panels', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    resetGatewayConfigCache()
  })

  describe('pure issuer & ownership helpers', () => {
    it('derives currently active issuers chronologically from newest-first logs', () => {
      const events: IssuerRoleEvent[] = [
        // Newest first: ISSUER_1 revoked at block 30, ISSUER_2 granted at block 25, ISSUER_1 granted at block 10
        {
          type: 'revoked',
          issuer: ISSUER_1,
          revokedBy: OWNER_ADDRESS,
          blockNumber: 30n,
          logIndex: 0,
          txHash: TX_HASH_2,
        },
        {
          type: 'granted',
          issuer: ISSUER_2,
          grantedBy: OWNER_ADDRESS,
          blockNumber: 25n,
          logIndex: 0,
          txHash: TX_HASH_1,
        },
        {
          type: 'granted',
          issuer: ISSUER_1,
          grantedBy: OWNER_ADDRESS,
          blockNumber: 10n,
          logIndex: 0,
          txHash: TX_HASH_1,
        },
      ]

      const active = deriveActiveIssuers(events)
      expect(active).toHaveLength(1)
      expect(active[0]?.address).toBe(ISSUER_2)
    })

    it('validates grant issuer address format, zero address, and duplicates', () => {
      const active = [
        { address: ISSUER_1, grantedBy: OWNER_ADDRESS, blockNumber: 10n, txHash: TX_HASH_1 },
      ]

      expect(validateGrantIssuerAddress('', active).ok).toBe(false)
      expect(validateGrantIssuerAddress('0x1234', active).ok).toBe(false)
      expect(
        validateGrantIssuerAddress('0x0000000000000000000000000000000000000000', active).ok,
      ).toBe(false)
      expect(validateGrantIssuerAddress(ISSUER_1.toLowerCase(), active).ok).toBe(false)
      expect(validateGrantIssuerAddress(` ${ISSUER_2} `, active)).toEqual({
        ok: true,
        address: ISSUER_2,
      })
    })

    it('validates candidate new owner address against format, zero address, and active owner', () => {
      expect(validateNewOwnerAddress('', OWNER_ADDRESS).ok).toBe(false)
      expect(validateNewOwnerAddress('not-an-address', OWNER_ADDRESS).ok).toBe(false)
      expect(
        validateNewOwnerAddress('0x0000000000000000000000000000000000000000', OWNER_ADDRESS).ok,
      ).toBe(false)
      expect(validateNewOwnerAddress(OWNER_ADDRESS.toLowerCase(), OWNER_ADDRESS).ok).toBe(false)
      expect(validateNewOwnerAddress(PENDING_OWNER, OWNER_ADDRESS)).toEqual({
        ok: true,
        address: PENDING_OWNER,
      })
    })
  })

  describe('ManageIssuersPanel', () => {
    it('renders active issuers & audit logs, grants new issuer, and invalidates caches', async () => {
      const queryClient = createTestQueryClient()
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

      const initialLogs: IssuerRoleEvent[] = [
        {
          type: 'granted',
          issuer: ISSUER_1,
          grantedBy: OWNER_ADDRESS,
          blockNumber: 100n,
          logIndex: 0,
          txHash: TX_HASH_1,
        },
      ]

      const publicGateway = createMockPublicGateway({
        getIssuerRoleLogs: vi.fn().mockResolvedValue(initialLogs),
      })
      const walletGateway = createMockWalletGateway()

      renderWithQuery(
        <ManageIssuersPanel
          roleStatus={OWNER_ROLE_STATUS}
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
        />,
        queryClient,
      )

      await waitFor(() => {
        expect(screen.getByTestId(`active-issuer-${ISSUER_1.toLowerCase()}`)).toBeInTheDocument()
      })
      expect(screen.getByTestId(`issuer-log-granted-${ISSUER_1.toLowerCase()}`)).toBeInTheDocument()

      fireEvent.change(screen.getByLabelText(/Alamat Wallet Lembaga/i), {
        target: { value: ISSUER_2 },
      })
      fireEvent.click(screen.getByRole('button', { name: /Tambah Issuer/i }))

      await waitFor(() => {
        expect(screen.getByTestId('grant-issuer-success')).toBeInTheDocument()
      })

      expect(walletGateway.grantIssuer).toHaveBeenCalledWith(ISSUER_2)
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: gatewayKeys.logsRoot(TEST_CONFIG.chainId, PROXY_ADDRESS),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: gatewayKeys.roleRoot(TEST_CONFIG.chainId, PROXY_ADDRESS, ISSUER_2),
      })
    })

    it('confirms and revokes an active issuer with error recovery', async () => {
      const initialLogs: IssuerRoleEvent[] = [
        {
          type: 'granted',
          issuer: ISSUER_1,
          grantedBy: OWNER_ADDRESS,
          blockNumber: 100n,
          logIndex: 0,
          txHash: TX_HASH_1,
        },
      ]

      const revokeIssuer = vi
        .fn()
        .mockRejectedValueOnce(new GatewayError('USER_REJECTED', 'Ditolak di Wallet.'))
        .mockResolvedValueOnce({
          txHash: TX_HASH_2,
          blockNumber: 556n,
        } satisfies TxExecutionResult)

      renderWithQuery(
        <ManageIssuersPanel
          roleStatus={OWNER_ROLE_STATUS}
          publicGateway={createMockPublicGateway({
            getIssuerRoleLogs: vi.fn().mockResolvedValue(initialLogs),
          })}
          walletGateway={createMockWalletGateway({ revokeIssuer })}
          config={TEST_CONFIG}
        />,
      )

      const item = await screen.findByTestId(`active-issuer-${ISSUER_1.toLowerCase()}`)
      fireEvent.click(within(item).getByRole('button', { name: /Cabut Akses/i }))

      const dialog = await screen.findByTestId('revoke-issuer-dialog')
      fireEvent.click(within(dialog).getByRole('button', { name: /Konfirmasi Cabut Issuer/i }))

      await waitFor(() => {
        expect(within(dialog).getByText(/Pencabutan Issuer Gagal/i)).toBeInTheDocument()
      })

      fireEvent.click(within(dialog).getByRole('button', { name: /Coba Lagi/i }))

      await waitFor(() => {
        expect(screen.getByTestId('revoke-issuer-success')).toBeInTheDocument()
      })
      expect(revokeIssuer).toHaveBeenLastCalledWith(ISSUER_1)
    })
  })

  describe('OwnershipTransferPanel', () => {
    it('requires confirmation checkbox, initiates 2-step transferOwnership, and renders UUPS upgrade logs', async () => {
      const upgradeEvents: ContractUpgradedEvent[] = [
        {
          implementation: V2_IMPL,
          blockNumber: 300n,
          logIndex: 0,
          txHash: TX_HASH_1,
        },
      ]
      const walletGateway = createMockWalletGateway()

      renderWithQuery(
        <OwnershipTransferPanel
          roleStatus={OWNER_ROLE_STATUS}
          publicGateway={createMockPublicGateway({
            getUpgradedLogs: vi.fn().mockResolvedValue(upgradeEvents),
          })}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
        />,
      )

      await waitFor(() => {
        expect(screen.getByText(V2_IMPL)).toBeInTheDocument()
      })

      fireEvent.change(screen.getByLabelText(/Alamat Wallet Calon Owner Baru/i), {
        target: { value: PENDING_OWNER },
      })
      fireEvent.click(screen.getByRole('button', { name: /Inisiasi Transfer Ownership/i }))

      expect(
        screen.getByText(/Centang konfirmasi keamanan alamat calon Owner terlebih dahulu/i),
      ).toBeInTheDocument()
      expect(walletGateway.transferOwnership).not.toHaveBeenCalled()

      fireEvent.click(screen.getByLabelText(/Saya memastikan alamat calon Owner baru valid/i))
      fireEvent.click(screen.getByRole('button', { name: /Inisiasi Transfer Ownership/i }))

      await waitFor(() => {
        expect(screen.getByTestId('transfer-ownership-success')).toBeInTheDocument()
      })
      expect(walletGateway.transferOwnership).toHaveBeenCalledWith(PENDING_OWNER)
    })

    it('lets Pending Owner acceptOwnership and locks Owner-only tabs in AdminWorkspace', async () => {
      const queryClient = createTestQueryClient()
      const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
      const walletGateway = createMockWalletGateway()

      renderWithQuery(
        <AdminWorkspace
          roleStatus={PENDING_OWNER_ROLE_STATUS}
          publicGateway={createMockPublicGateway()}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
        />,
        queryClient,
      )

      // Defaults to ownership tab when pendingOwner && !isOwner
      expect(await screen.findByTestId('accept-ownership-card')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /Terima Kepemilikan/i }))
      await waitFor(() => {
        expect(screen.getByTestId('accept-ownership-success')).toBeInTheDocument()
      })
      expect(walletGateway.acceptOwnership).toHaveBeenCalledTimes(1)
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: gatewayKeys.roleRoot(TEST_CONFIG.chainId, PROXY_ADDRESS, PENDING_OWNER),
      })

      // Switch to Kelola Issuer -> shows lock banner and disabled button
      const issuersTab = screen.getByRole('tab', { name: /Kelola Issuer/i })
      fireEvent.mouseDown(issuersTab, { button: 0 })
      fireEvent.click(issuersTab)
      expect(await screen.findByTestId('admin-owner-lock-banner')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Tambah Issuer/i })).toBeDisabled()

      // Switch to Audit Semua Sertifikat -> shows lock notice and no revoke button
      const auditTab = screen.getByRole('tab', { name: /Audit Semua Sertifikat/i })
      fireEvent.mouseDown(auditTab, { button: 0 })
      fireEvent.click(auditTab)
      expect(
        await screen.findByText(/Pencabutan lintas Issuer hanya tersedia untuk Owner aktif/i),
      ).toBeInTheDocument()
    })
  })

  describe('AdminAuditTable', () => {
    it('audits certificates across all issuers and lets Owner revoke any certificate', async () => {
      const issuedLogs: CertificateIssuedEvent[] = [
        {
          certificateId: 21n,
          documentHash: CERT_HASH_1,
          issuer: ISSUER_2,
          recipientName: 'Dewi Anggraini',
          courseTitle: 'Ethereum Security Audit',
          issuerName: 'Lembaga Mitra B',
          issuedAt: 1_760_000_000,
          expiresAt: 0,
          blockNumber: 700n,
          logIndex: 0,
          txHash: TX_HASH_1,
        },
      ]
      const revokedLogs: CertificateRevokedEvent[] = []
      const verifications = [
        {
          status: 'VALID' as const,
          certificate: {
            certificateId: 21n,
            documentHash: CERT_HASH_1,
            issuer: ISSUER_2,
            issuedAt: 1_760_000_000,
            revoked: false,
            expiresAt: 0,
            revokedAt: 0,
            issuerName: 'Lembaga Mitra B',
            recipientName: 'Dewi Anggraini',
            courseTitle: 'Ethereum Security Audit',
            revocationReason: '',
          },
        },
      ]

      const publicGateway = createMockPublicGateway({
        getCertificateIssuedLogs: vi.fn().mockResolvedValue(issuedLogs),
        getCertificateRevokedLogs: vi.fn().mockResolvedValue(revokedLogs),
        batchVerifyByIds: vi.fn().mockResolvedValue(verifications),
      })
      const walletGateway = createMockWalletGateway()

      renderWithQuery(
        <AdminAuditTable
          roleStatus={OWNER_ROLE_STATUS}
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
        />,
      )

      const row = await screen.findByTestId('history-row-21')
      expect(publicGateway.getCertificateIssuedLogs).toHaveBeenCalledWith(
        expect.objectContaining({ issuer: undefined }),
      )
      expect(within(row).getByText(/Dewi Anggraini/)).toBeInTheDocument()

      fireEvent.click(within(row).getByRole('button', { name: 'Cabut' }))

      const dialog = await screen.findByTestId('revoke-certificate-dialog')
      fireEvent.change(within(dialog).getByLabelText(/Alasan Pencabutan/i), {
        target: { value: 'Audit admin: data tidak sah' },
      })
      fireEvent.click(within(dialog).getByRole('button', { name: /Cabut Sertifikat Permanen/i }))

      await waitFor(() => {
        expect(within(dialog).getByTestId('revoke-success-state')).toBeInTheDocument()
      })
      expect(walletGateway.revokeCertificate).toHaveBeenCalledWith(
        21n,
        'Audit admin: data tidak sah',
      )
    })
  })
})
