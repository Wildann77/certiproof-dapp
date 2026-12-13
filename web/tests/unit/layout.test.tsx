import '@testing-library/jest-dom/vitest'
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PortalShell } from '@/components/layout/PortalShell'
import { PublicShell } from '@/components/layout/PublicShell'
import {
  type Address,
  createGatewayWagmiConfig,
  GatewayError,
  GatewayWalletProvider,
  shouldRetryGatewayQuery,
} from '@/lib/gateway'
import { createAppQueryClient } from '@/router'
import { RootErrorFallback } from '@/routes/__root'

const mockInvalidate = vi.fn()

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>()
  return {
    ...actual,
    useRouter: () => ({
      invalidate: mockInvalidate,
    }),
  }
})

const ISSUER_ADDRESS = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' as Address
const PROXY_ADDRESS = '0x1111111111111111111111111111111111111111' as Address

describe('T021 Dual-Shell Layout & Provider Boundaries', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  describe('PublicShell', () => {
    it('renders editorial header, Portal link, dark footer, and zero Connect Wallet CTA', () => {
      render(
        <PublicShell networkLabel="Sepolia · 11155111">
          <div>Konten Verifikasi</div>
        </PublicShell>,
      )

      expect(screen.getByRole('link', { name: /certiproof beranda/i })).toHaveAttribute('href', '/')
      expect(
        screen.getByRole('link', { name: /portal.*buka portal issuer|buka portal issuer/i }),
      ).toHaveAttribute('href', '/issuer')
      expect(screen.queryByRole('link', { name: /super admin/i })).not.toBeInTheDocument()
      expect(screen.getByText('Sepolia · 11155111')).toBeInTheDocument()
      expect(screen.getByText('Konten Verifikasi')).toBeInTheDocument()
      expect(screen.getByText(/tanpa unggah file dan tanpa akun atau wallet/i)).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /wallet/i })).not.toBeInTheDocument()
    })
  })

  describe('PortalShell', () => {
    it('renders disconnected state and EIP-6963 multi-connector picker', () => {
      const onConnect = vi.fn()

      render(
        <PortalShell
          connectors={[
            { id: 'io.metamask', name: 'MetaMask' },
            { id: 'io.rabby', name: 'Rabby Wallet' },
          ]}
          onConnect={onConnect}
        >
          <div>Workspace</div>
        </PortalShell>,
      )

      expect(screen.getByTestId('role-badge')).toHaveTextContent('Belum Terhubung')
      expect(screen.getByTestId('network-pill')).toHaveTextContent('Sepolia · 11155111')
      expect(screen.queryByLabelText('Sidebar portal')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /buka menu navigasi portal/i }),
      ).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /kelola issuer/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /terbitkan sertifikat/i })).not.toBeInTheDocument()

      fireEvent.click(screen.getByTestId('wallet-connect-button'))
      expect(screen.getByText('Pilih Penyedia Wallet (EIP-6963)')).toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /rabby wallet/i }))
      expect(onConnect).toHaveBeenCalledWith('io.rabby')
    })

    it('hides sidebar completely for unregistered wallet with Tidak Terdaftar badge', () => {
      render(
        <PortalShell
          isConnected
          connectedAddress={ISSUER_ADDRESS}
          activeChainId={11155111}
          targetChainId={11155111}
        >
          <div>Blocked</div>
        </PortalShell>,
      )

      expect(screen.getByTestId('role-badge')).toHaveTextContent('Tidak Terdaftar')
      expect(screen.queryByLabelText('Sidebar portal')).not.toBeInTheDocument()
      expect(screen.queryByText('Super Admin')).not.toBeInTheDocument()
      expect(screen.queryByText('Portal Issuer')).not.toBeInTheDocument()
    })

    it('renders connected Authorized Issuer state without Super Admin section and opens mobile drawer', () => {
      const onDisconnect = vi.fn()

      render(
        <PortalShell
          activeNav="issue"
          isConnected
          connectedAddress={ISSUER_ADDRESS}
          activeChainId={11155111}
          targetChainId={11155111}
          isIssuer
          onDisconnect={onDisconnect}
        >
          <div>Form Terbit</div>
        </PortalShell>,
      )

      expect(screen.getByTestId('role-badge')).toHaveTextContent('Authorized Issuer')
      expect(screen.getByTestId('wallet-pill')).toHaveTextContent('0x7099…79C8')

      const issueLink = screen.getByRole('link', { name: /terbitkan sertifikat/i })
      expect(issueLink).toHaveAttribute('aria-current', 'page')
      expect(issueLink).not.toHaveAttribute('aria-disabled')

      expect(screen.queryByText('Super Admin')).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /kelola issuer/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /transfer ownership/i })).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: /audit semua sertifikat/i }),
      ).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /putus koneksi/i }))
      expect(onDisconnect).toHaveBeenCalledTimes(1)

      fireEvent.click(screen.getByRole('button', { name: /buka menu navigasi portal/i }))
      expect(screen.getByText('Portal CertiProof')).toBeInTheDocument()
    })

    it('shows only Terima Ownership for Pending Owner on valid network', () => {
      render(
        <PortalShell
          activeNav="admin-ownership"
          isConnected
          connectedAddress={ISSUER_ADDRESS}
          activeChainId={11155111}
          targetChainId={11155111}
          isPendingOwner
        >
          <div>Pending Owner Panel</div>
        </PortalShell>,
      )

      expect(screen.getByTestId('role-badge')).toHaveTextContent('Calon Owner')
      expect(screen.getByRole('link', { name: /terima ownership/i })).toHaveAttribute(
        'aria-current',
        'page',
      )
      expect(screen.queryByRole('link', { name: /kelola issuer/i })).not.toBeInTheDocument()
      expect(
        screen.queryByRole('link', { name: /audit semua sertifikat/i }),
      ).not.toBeInTheDocument()
      expect(screen.queryByText('Portal Issuer')).not.toBeInTheDocument()
    })

    it('renders wrong-network warning pill with switch network action and hides sidebar', () => {
      const onSwitchNetwork = vi.fn()

      render(
        <PortalShell
          isConnected
          connectedAddress={ISSUER_ADDRESS}
          activeChainId={1}
          targetChainId={31337}
          isOwner
          isIssuer
          onSwitchNetwork={onSwitchNetwork}
        >
          <div>Konten</div>
        </PortalShell>,
      )

      expect(screen.getByTestId('role-badge')).toHaveTextContent('Owner · Authorized Issuer')
      expect(screen.getByTestId('network-pill')).toHaveTextContent('Jaringan Salah (1)')
      expect(screen.queryByLabelText('Sidebar portal')).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /buka menu navigasi portal/i }),
      ).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: /pindah jaringan/i }))
      expect(onSwitchNetwork).toHaveBeenCalledTimes(1)
    })
  })

  describe('GatewayWalletProvider, QueryClient & RootErrorFallback', () => {
    it('configures QueryClient with RPC quota protection and mounts GatewayWalletProvider', () => {
      const queryClient = createAppQueryClient()
      const queryDefaults = queryClient.getDefaultOptions().queries

      expect(queryDefaults?.staleTime).toBe(30_000)
      expect(queryDefaults?.gcTime).toBe(5 * 60_000)
      expect(queryDefaults?.refetchOnWindowFocus).toBe(false)
      expect(queryDefaults?.refetchInterval).toBe(false)
      expect(queryDefaults?.retry).toBe(shouldRetryGatewayQuery)

      const wagmiConfig = createGatewayWagmiConfig({
        chainId: 31337,
        rpcUrl: 'http://127.0.0.1:8545',
        contractAddress: PROXY_ADDRESS,
        deployBlock: 0n,
        logChunkSize: 5000,
      })

      render(
        <QueryClientProvider client={queryClient}>
          <GatewayWalletProvider config={wagmiConfig}>
            <div>Portal Ready</div>
          </GatewayWalletProvider>
        </QueryClientProvider>,
      )

      expect(screen.getByText('Portal Ready')).toBeInTheDocument()
    })

    it('normalizes error in RootErrorFallback and triggers retry reset + router invalidate', () => {
      const queryClient = createAppQueryClient()
      const reset = vi.fn()

      render(
        <QueryClientProvider client={queryClient}>
          <RootErrorFallback
            error={new GatewayError('RPC_NETWORK_ERROR', 'RPC timeout sementara.')}
            reset={reset}
          />
        </QueryClientProvider>,
      )

      expect(screen.getByRole('alert')).toHaveTextContent('RPC timeout sementara.')

      fireEvent.click(screen.getByRole('button', { name: /coba lagi/i }))
      expect(reset).toHaveBeenCalledTimes(1)
      expect(mockInvalidate).toHaveBeenCalledTimes(1)
    })
  })
})
