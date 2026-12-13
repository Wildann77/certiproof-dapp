import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { http } from 'viem'
import { anvil, sepolia } from 'viem/chains'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createConfig, mock } from 'wagmi'
import { PortalRoutePending } from '@/components/layout/PortalRoutePending'
import { PortalWorkspaceFrame } from '@/components/wallet/PortalWorkspaceFrame'
import { AdminWorkspace } from '@/features/admin/AdminWorkspace'
import { IssuerWorkspace } from '@/features/issuer/IssuerWorkspace'
import {
  type Address,
  type GatewayConfig,
  GatewayWalletProvider,
  type PublicGatewayPort,
  type RoleStatus,
  resetGatewayConfigCache,
  type WalletGatewayPort,
} from '@/lib/gateway'
import { parsePortalHref, validateAdminSearch, validateIssuerSearch } from '@/lib/portalSearch'

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const PROXY_ADDRESS = '0x2222222222222222222222222222222222222222' as Address
const OWNER_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' as Address
const ISSUER_ADDRESS = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const PENDING_OWNER_ADDRESS = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC' as Address

const TEST_CONFIG: GatewayConfig = {
  chainId: 31337,
  rpcUrl: 'http://127.0.0.1:8545',
  contractAddress: PROXY_ADDRESS,
  deployBlock: 1n,
  explorerUrl: '',
  logChunkSize: 5_000,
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

function createMockPublicGateway(overrides: Partial<PublicGatewayPort> = {}): PublicGatewayPort {
  return {
    verifyByHash: vi.fn().mockResolvedValue({ status: 'NOT_FOUND', certificate: null }),
    verifyById: vi.fn().mockResolvedValue({ status: 'NOT_FOUND', certificate: null }),
    batchVerifyByIds: vi.fn().mockResolvedValue([]),
    getRoleStatus: vi.fn().mockResolvedValue({
      address: ISSUER_ADDRESS,
      owner: OWNER_ADDRESS,
      pendingOwner: null,
      isOwner: false,
      isPendingOwner: false,
      isIssuer: false,
    } satisfies RoleStatus),
    getTotalCertificates: vi.fn().mockResolvedValue(0n),
    getCertificateIssuedLogs: vi.fn().mockResolvedValue([]),
    getCertificateRevokedLogs: vi.fn().mockResolvedValue([]),
    getIssuerRoleLogs: vi.fn().mockResolvedValue([]),
    getUpgradedLogs: vi.fn().mockResolvedValue([]),
    ...overrides,
  }
}

function createMockWalletGateway(): WalletGatewayPort {
  return {
    issueCertificate: vi.fn(),
    revokeCertificate: vi.fn(),
    grantIssuer: vi.fn(),
    revokeIssuer: vi.fn(),
    transferOwnership: vi.fn(),
    acceptOwnership: vi.fn(),
  }
}

function createMockWagmiConfig(
  address: Address,
  initialChain: typeof anvil | typeof sepolia = anvil,
) {
  const chains =
    initialChain.id === sepolia.id ? ([sepolia, anvil] as const) : ([anvil, sepolia] as const)
  return createConfig({
    chains,
    connectors: [
      mock({
        accounts: [address],
      }),
    ],
    transports: {
      [anvil.id]: http('http://127.0.0.1:8545'),
      [sepolia.id]: http('http://127.0.0.1:8545'),
    },
    ssr: false,
  })
}

function renderWithQuery(ui: ReactNode) {
  return render(<QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>)
}

describe('T031 Portal Lazy Routes & Workspace Integration', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    resetGatewayConfigCache()
  })

  describe('portalSearch validators & href parser', () => {
    it('validates /issuer and /admin search params and ignores unsupported values', () => {
      expect(validateIssuerSearch({})).toEqual({})
      expect(validateIssuerSearch({ tab: 'history' })).toEqual({ tab: 'history' })
      expect(validateIssuerSearch({ tab: 'issue' })).toEqual({ tab: 'issue' })
      expect(validateIssuerSearch({ tab: 'unknown' })).toEqual({})
      expect(validateIssuerSearch({ tab: 123 })).toEqual({})

      expect(validateAdminSearch({})).toEqual({})
      expect(validateAdminSearch({ tab: 'issuers' })).toEqual({ tab: 'issuers' })
      expect(validateAdminSearch({ tab: 'ownership' })).toEqual({ tab: 'ownership' })
      expect(validateAdminSearch({ tab: 'audit' })).toEqual({ tab: 'audit' })
      expect(validateAdminSearch({ tab: 'invalid' })).toEqual({})
    })

    it('parses portal sidebar and guard hrefs into typed targets', () => {
      expect(parsePortalHref('/issuer')).toEqual({ to: '/issuer', search: {} })
      expect(parsePortalHref('/issuer?tab=history')).toEqual({
        to: '/issuer',
        search: { tab: 'history' },
      })
      expect(parsePortalHref('/admin')).toEqual({ to: '/admin', search: {} })
      expect(parsePortalHref('/admin?tab=ownership')).toEqual({
        to: '/admin',
        search: { tab: 'ownership' },
      })
      expect(parsePortalHref('/admin?tab=audit')).toEqual({
        to: '/admin',
        search: { tab: 'audit' },
      })
      expect(parsePortalHref('/')).toBeNull()
    })
  })

  describe('PortalRoutePending', () => {
    it('renders accessible loading skeleton matching portal shell geometry', () => {
      render(<PortalRoutePending />)
      expect(screen.getByLabelText('Memuat portal workspace')).toHaveAttribute('aria-busy', 'true')
    })
  })

  describe('IssuerWorkspace', () => {
    it('renders issuance and history tabs and syncs tab changes', async () => {
      const onTabChange = vi.fn()
      const publicGateway = createMockPublicGateway()
      const walletGateway = createMockWalletGateway()

      const { rerender } = renderWithQuery(
        <IssuerWorkspace
          issuerAddress={ISSUER_ADDRESS}
          activeTab="issue"
          onTabChange={onTabChange}
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={TEST_CONFIG}
        />,
      )

      expect(screen.getByRole('tab', { name: /terbitkan sertifikat/i })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      expect(screen.getByRole('tablist')).not.toHaveClass('lg:hidden')
      expect(screen.getByRole('tab', { name: /riwayat saya/i })).toHaveAttribute(
        'aria-selected',
        'false',
      )

      fireEvent.mouseDown(screen.getByRole('tab', { name: /riwayat saya/i }))
      expect(onTabChange).toHaveBeenCalledWith('history')

      rerender(
        <QueryClientProvider client={createTestQueryClient()}>
          <IssuerWorkspace
            issuerAddress={ISSUER_ADDRESS}
            activeTab="history"
            onTabChange={onTabChange}
            publicGateway={publicGateway}
            walletGateway={walletGateway}
            config={TEST_CONFIG}
            hideDesktopTabs
          />
        </QueryClientProvider>,
      )

      await waitFor(() => {
        expect(screen.getByTestId('issuer-history-table')).toBeInTheDocument()
      })
      expect(screen.getByRole('tablist')).toHaveClass('lg:hidden')
    })
  })

  describe('PortalWorkspaceFrame', () => {
    it('coordinates single Wagmi session across PortalShell topbar, sidebar nav, and IssuerWorkspace', async () => {
      const onPortalNavigate = vi.fn()
      const publicGateway = createMockPublicGateway({
        getRoleStatus: vi.fn().mockResolvedValue({
          address: ISSUER_ADDRESS,
          owner: OWNER_ADDRESS,
          pendingOwner: null,
          isOwner: false,
          isPendingOwner: false,
          isIssuer: true,
        }),
      })
      const walletGateway = createMockWalletGateway()
      const wagmiConfig = createMockWagmiConfig(ISSUER_ADDRESS, anvil)

      renderWithQuery(
        <GatewayWalletProvider config={wagmiConfig}>
          <PortalWorkspaceFrame
            requiredRole="issuer"
            activeNav="issue"
            onPortalNavigate={onPortalNavigate}
            gateway={publicGateway}
            config={TEST_CONFIG}
          >
            {({ address }) => (
              <IssuerWorkspace
                issuerAddress={address}
                activeTab="issue"
                publicGateway={publicGateway}
                walletGateway={walletGateway}
                config={TEST_CONFIG}
              />
            )}
          </PortalWorkspaceFrame>
        </GatewayWalletProvider>,
      )

      expect(screen.getByTestId('role-badge')).toHaveTextContent('Belum Terhubung')
      expect(screen.getByTestId('wallet-guard-disconnected')).toBeInTheDocument()

      fireEvent.click(screen.getByTestId('wallet-connect-button'))

      await waitFor(() => {
        expect(screen.getByTestId('role-badge')).toHaveTextContent('Authorized Issuer')
      })

      expect(screen.getByTestId('wallet-pill')).toHaveTextContent('0x7099…79C8')
      expect(screen.getByRole('link', { name: /terbitkan sertifikat/i })).toHaveAttribute(
        'aria-current',
        'page',
      )
      expect(screen.queryByRole('link', { name: /kelola issuer/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /transfer ownership/i })).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: /audit semua sertifikat/i }),
      ).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('link', { name: /riwayat saya/i }))
      expect(onPortalNavigate).toHaveBeenCalledWith('/issuer?tab=history')
    })

    it('highlights Transfer Ownership for PendingOwner on /admin and renders AdminWorkspace', async () => {
      const publicGateway = createMockPublicGateway({
        getRoleStatus: vi.fn().mockResolvedValue({
          address: PENDING_OWNER_ADDRESS,
          owner: OWNER_ADDRESS,
          pendingOwner: PENDING_OWNER_ADDRESS,
          isOwner: false,
          isPendingOwner: true,
          isIssuer: false,
        }),
      })
      const walletGateway = createMockWalletGateway()
      const wagmiConfig = createMockWagmiConfig(PENDING_OWNER_ADDRESS, anvil)

      renderWithQuery(
        <GatewayWalletProvider config={wagmiConfig}>
          <PortalWorkspaceFrame
            requiredRole="admin"
            activeNav={(roleStatus) =>
              roleStatus && !roleStatus.isOwner && roleStatus.isPendingOwner
                ? 'admin-ownership'
                : 'admin-issuers'
            }
            gateway={publicGateway}
            config={TEST_CONFIG}
          >
            {({ roleStatus }) => (
              <AdminWorkspace
                roleStatus={roleStatus}
                publicGateway={publicGateway}
                walletGateway={walletGateway}
                config={TEST_CONFIG}
              />
            )}
          </PortalWorkspaceFrame>
        </GatewayWalletProvider>,
      )

      fireEvent.click(screen.getByTestId('wallet-connect-button'))

      await waitFor(() => {
        expect(screen.getByTestId('role-badge')).toHaveTextContent('Calon Owner')
      })

      expect(screen.getByRole('link', { name: /terima ownership/i })).toHaveAttribute(
        'aria-current',
        'page',
      )
      expect(screen.queryByRole('link', { name: /kelola issuer/i })).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: /audit semua sertifikat/i }),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('tab', { name: /terima ownership/i })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      expect(screen.queryByRole('tab', { name: /kelola issuer/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('tab', { name: /audit semua sertifikat/i })).not.toBeInTheDocument()
    })
  })
})
