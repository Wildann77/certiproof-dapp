import '@testing-library/jest-dom/vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { http } from 'viem'
import { anvil, mainnet, sepolia } from 'viem/chains'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createConfig, mock } from 'wagmi'
import { WalletGuard, WalletGuardView } from '@/components/wallet/WalletGuard'
import {
  type Address,
  type GatewayConfig,
  GatewayError,
  GatewayWalletProvider,
  gatewayKeys,
  type PublicGatewayPort,
  ROLE_STALE_TIME_MS,
  type RoleStatus,
  resetGatewayConfigCache,
  roleStatusQueryOptions,
  summarizeRoleStatus,
  useRoleStatusQuery,
  type WalletSessionState,
} from '@/lib/gateway'

const PROXY_ADDRESS = '0x2222222222222222222222222222222222222222' as Address
const OWNER_ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' as Address
const ISSUER_ADDRESS = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const PENDING_OWNER_ADDRESS = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC' as Address
const GUEST_ADDRESS = '0x90F79bf6EB2c4f870365E785982E1f101E93b906' as Address

const TEST_CONFIG: GatewayConfig = {
  chainId: 11155111,
  rpcUrl: 'https://ethereum-sepolia-rpc.publicnode.com',
  contractAddress: PROXY_ADDRESS,
  deployBlock: 100n,
  explorerUrl: 'https://sepolia.etherscan.io',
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
      address: GUEST_ADDRESS,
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

function createMockSession(overrides: Partial<WalletSessionState> = {}): WalletSessionState {
  return {
    isConnected: false,
    address: null,
    activeChainId: null,
    targetChainId: 11155111,
    isWrongChain: false,
    connectors: [{ id: 'io.metamask', name: 'MetaMask' }],
    isConnecting: false,
    isSwitchingNetwork: false,
    actionError: null,
    connectWallet: vi.fn().mockResolvedValue(undefined),
    disconnectWallet: vi.fn(),
    switchToTargetChain: vi.fn().mockResolvedValue(undefined),
    clearActionError: vi.fn(),
    ...overrides,
  }
}

function createRole(overrides: Partial<RoleStatus> = {}): RoleStatus {
  return {
    address: ISSUER_ADDRESS,
    owner: OWNER_ADDRESS,
    pendingOwner: null,
    isOwner: false,
    isPendingOwner: false,
    isIssuer: false,
    ...overrides,
  }
}

function renderWithQuery(ui: ReactNode, queryClient = createTestQueryClient()) {
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('T027 Role Status Hook & WalletGuard', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    resetGatewayConfigCache()
  })

  describe('summarizeRoleStatus & roleStatusQueryOptions', () => {
    it('maps all role combinations accurately', () => {
      expect(summarizeRoleStatus(null, false).label).toBe('Belum Terhubung')
      expect(summarizeRoleStatus(createRole({ isOwner: true, isIssuer: true }), true).label).toBe(
        'Owner · Authorized Issuer',
      )
      expect(summarizeRoleStatus(createRole({ isOwner: true, isIssuer: false }), true).label).toBe(
        'Owner',
      )
      expect(summarizeRoleStatus(createRole({ isOwner: false, isIssuer: true }), true).label).toBe(
        'Authorized Issuer',
      )
      expect(summarizeRoleStatus(createRole({ isPendingOwner: true }), true).label).toBe(
        'Calon Owner',
      )
      expect(summarizeRoleStatus(createRole(), true).label).toBe('Tidak Terotorisasi')
    })

    it('configures 60s staleTime, no window focus refetch, and address-bound query keys', () => {
      const gateway = createMockPublicGateway()
      const options = roleStatusQueryOptions({
        gateway,
        chainId: 31337,
        contractAddress: PROXY_ADDRESS,
        connectedAddress: ISSUER_ADDRESS,
      })

      expect(ROLE_STALE_TIME_MS).toBe(60_000)
      expect(options.staleTime).toBe(60_000)
      expect(options.refetchOnWindowFocus).toBe(false)
      expect(options.refetchInterval).toBe(false)
      expect(options.queryKey).toEqual(gatewayKeys.roleStatus(31337, PROXY_ADDRESS, ISSUER_ADDRESS))
    })

    it('fetches role status per connected address and normalizes RPC errors', async () => {
      const getRoleStatus = vi.fn((address: Address) => {
        if (address === OWNER_ADDRESS) {
          return Promise.resolve(
            createRole({ address: OWNER_ADDRESS, isOwner: true, isIssuer: false }),
          )
        }
        return Promise.reject(new GatewayError('RPC_NETWORK_ERROR', 'RPC timeout'))
      })
      const gateway = createMockPublicGateway({ getRoleStatus })
      const queryClient = createTestQueryClient()

      const { result, rerender } = renderHook(
        ({ address }: { address: Address | null }) =>
          useRoleStatusQuery({ address, gateway, config: TEST_CONFIG }),
        {
          initialProps: { address: OWNER_ADDRESS as Address | null },
          wrapper: ({ children }) => (
            <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
          ),
        },
      )

      await waitFor(() => {
        expect(result.current.roleStatus?.isOwner).toBe(true)
      })
      expect(result.current.roleStatus?.isIssuer).toBe(false)

      rerender({ address: GUEST_ADDRESS })

      await waitFor(
        () => {
          expect(result.current.error?.code).toBe('RPC_NETWORK_ERROR')
        },
        { timeout: 5_000 },
      )
    })
  })

  describe('WalletGuardView', () => {
    it('renders connect prompt when disconnected and opens EIP-6963 picker for multiple connectors', () => {
      const connectWallet = vi.fn().mockResolvedValue(undefined)
      const session = createMockSession({
        isConnected: false,
        connectors: [
          { id: 'io.metamask', name: 'MetaMask' },
          { id: 'app.rabby', name: 'Rabby Wallet' },
        ],
        connectWallet,
      })

      renderWithQuery(
        <WalletGuardView requiredRole="issuer" session={session} roleStatus={null}>
          <div>Protected Content</div>
        </WalletGuardView>,
      )

      expect(screen.getByTestId('wallet-guard-disconnected')).toBeInTheDocument()
      expect(screen.queryByText('Protected Content')).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /Hubungkan Wallet/i }))
      expect(screen.getByText(/Pilih Penyedia Wallet \(EIP-6963\)/i)).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /Rabby Wallet/i }))
      expect(connectWallet).toHaveBeenCalledWith('app.rabby')
    })

    it('blocks portal content on wrong chain and triggers switchToTargetChain', () => {
      const switchToTargetChain = vi.fn().mockResolvedValue(undefined)
      const session = createMockSession({
        isConnected: true,
        address: ISSUER_ADDRESS,
        activeChainId: 1,
        targetChainId: 11155111,
        isWrongChain: true,
        switchToTargetChain,
      })

      renderWithQuery(
        <WalletGuardView
          requiredRole="issuer"
          session={session}
          roleStatus={createRole({ isIssuer: true })}
        >
          <div>Issuer Form</div>
        </WalletGuardView>,
      )

      expect(screen.getByTestId('wallet-guard-wrong-chain')).toBeInTheDocument()
      expect(screen.queryByText('Issuer Form')).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /Pindah Jaringan/i }))
      expect(switchToTargetChain).toHaveBeenCalledTimes(1)
    })

    it('renders loading skeleton and RPC error retry controls', () => {
      const onRetry = vi.fn()
      const session = createMockSession({
        isConnected: true,
        address: ISSUER_ADDRESS,
        activeChainId: 11155111,
      })

      const { rerender } = renderWithQuery(
        <WalletGuardView requiredRole="issuer" session={session} roleStatus={null} isLoading>
          <div>Issuer Form</div>
        </WalletGuardView>,
      )

      expect(screen.getByLabelText(/Memeriksa otorisasi Wallet/i)).toHaveAttribute(
        'aria-busy',
        'true',
      )

      rerender(
        <QueryClientProvider client={createTestQueryClient()}>
          <WalletGuardView
            requiredRole="issuer"
            session={session}
            roleStatus={null}
            error={new GatewayError('RPC_NETWORK_ERROR', 'Node RPC tidak merespons')}
            onRetry={onRetry}
          >
            <div>Issuer Form</div>
          </WalletGuardView>
        </QueryClientProvider>,
      )

      expect(screen.getByTestId('wallet-guard-error')).toBeInTheDocument()
      expect(screen.getByText(/Node RPC tidak merespons/i)).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /Coba Lagi/i }))
      expect(onRetry).toHaveBeenCalledTimes(1)
    })

    it('blocks Owner-only wallet on /issuer and directs to /admin', () => {
      const onNavigate = vi.fn()
      const session = createMockSession({
        isConnected: true,
        address: OWNER_ADDRESS,
        activeChainId: 11155111,
      })

      renderWithQuery(
        <WalletGuardView
          requiredRole="issuer"
          session={session}
          roleStatus={createRole({ address: OWNER_ADDRESS, isOwner: true, isIssuer: false })}
          onNavigate={onNavigate}
        >
          <div>Issuer Form</div>
        </WalletGuardView>,
      )

      expect(screen.getByTestId('wallet-guard-unauthorized')).toBeInTheDocument()
      expect(screen.getByText(/Status Peran: Owner/i)).toBeInTheDocument()
      expect(
        screen.getByText(/Owner Belum Terdaftar sebagai Authorized Issuer/i),
      ).toBeInTheDocument()
      expect(screen.queryByText('Issuer Form')).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('link', { name: /Buka Super Admin/i }))
      expect(onNavigate).toHaveBeenCalledWith('/admin')
    })

    it('allows Authorized Issuer on /issuer and allows both Owner and PendingOwner on /admin', () => {
      const session = createMockSession({
        isConnected: true,
        address: ISSUER_ADDRESS,
        activeChainId: 11155111,
      })

      const { rerender } = renderWithQuery(
        <WalletGuardView
          requiredRole="issuer"
          session={session}
          roleStatus={createRole({ address: ISSUER_ADDRESS, isIssuer: true })}
        >
          {({ address }) => <div>Issuer Active: {address}</div>}
        </WalletGuardView>,
      )

      expect(screen.getByTestId('wallet-guard-authorized')).toBeInTheDocument()
      expect(screen.getByText(`Issuer Active: ${ISSUER_ADDRESS}`)).toBeInTheDocument()

      rerender(
        <QueryClientProvider client={createTestQueryClient()}>
          <WalletGuardView
            requiredRole="admin"
            session={{ ...session, address: PENDING_OWNER_ADDRESS }}
            roleStatus={createRole({
              address: PENDING_OWNER_ADDRESS,
              pendingOwner: PENDING_OWNER_ADDRESS,
              isPendingOwner: true,
              isOwner: false,
            })}
          >
            <div>Admin Accept Ownership Panel</div>
          </WalletGuardView>
        </QueryClientProvider>,
      )

      expect(screen.getByText('Admin Accept Ownership Panel')).toBeInTheDocument()
    })
  })

  describe('WalletGuard + GatewayWalletProvider integration', () => {
    it('detects wrong chain from Wagmi mock connector and unlocks after switching to target chain', async () => {
      const wagmiConfig = createConfig({
        chains: [sepolia, anvil, mainnet],
        connectors: [
          mock({
            accounts: [ISSUER_ADDRESS],
            features: { defaultConnected: true },
          }),
        ],
        transports: {
          [sepolia.id]: http('http://127.0.0.1:8545'),
          [anvil.id]: http('http://127.0.0.1:8545'),
          [mainnet.id]: http('http://127.0.0.1:8545'),
        },
        ssr: false,
      })

      const gateway = createMockPublicGateway({
        getRoleStatus: vi
          .fn()
          .mockResolvedValue(createRole({ address: ISSUER_ADDRESS, isIssuer: true })),
      })

      const anvilConfig: GatewayConfig = {
        ...TEST_CONFIG,
        chainId: 31337,
        rpcUrl: 'http://127.0.0.1:8545',
      }

      renderWithQuery(
        <GatewayWalletProvider config={wagmiConfig}>
          <WalletGuard requiredRole="issuer" gateway={gateway} config={anvilConfig}>
            <div>Anvil Issuer Workspace</div>
          </WalletGuard>
        </GatewayWalletProvider>,
      )

      expect(screen.getByTestId('wallet-guard-disconnected')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /Hubungkan Wallet/i }))

      // Mock connector starts on chains[0] (Sepolia 11155111), while config targets Anvil (31337).
      await waitFor(() => {
        expect(screen.getByTestId('wallet-guard-wrong-chain')).toBeInTheDocument()
      })
      // Still reads role status on target RPC so topbar RoleBadge stays accurate.
      await waitFor(() => {
        expect(gateway.getRoleStatus).toHaveBeenCalledWith(
          ISSUER_ADDRESS,
          expect.objectContaining({ signal: expect.any(AbortSignal) }),
        )
      })

      fireEvent.click(screen.getByRole('button', { name: /Pindah Jaringan/i }))

      await waitFor(() => {
        expect(screen.getByText('Anvil Issuer Workspace')).toBeInTheDocument()
      })
    })
  })
})
