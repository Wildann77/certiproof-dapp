import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorBanner } from '@/components/ErrorBanner'
import { FileDropzone } from '@/components/FileDropzone'
import { PortalShell } from '@/components/layout/PortalShell'
import { PublicShell } from '@/components/layout/PublicShell'
import { ProofInspector } from '@/components/ProofInspector'
import { QrCodeViewer } from '@/components/QrCodeViewer'
import { StatusBadge } from '@/components/StatusBadge'
import { THEME_STORAGE_KEY, ThemeToggle } from '@/components/ThemeToggle'
import { SIMPLE_TX_STEPS, TxStepper } from '@/components/TxStepper'
import type { CertificateStatus } from '@/lib/gateway'

const SAMPLE_HASH = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'
const SAMPLE_ADDRESS = '0x1111111111111111111111111111111111111111'
const SAMPLE_CONTRACT = '0x2222222222222222222222222222222222222222'
const SAMPLE_TX_HASH = '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'

describe('T020 Reusable Domain Components', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  describe('StatusBadge', () => {
    it.each<CertificateStatus>(['VALID', 'REVOKED', 'EXPIRED', 'NOT_FOUND'])(
      'renders explicit text label and decorative icon for %s',
      (status) => {
        const { container } = render(<StatusBadge status={status} />)

        expect(screen.getByText(status)).toBeInTheDocument()
        const svg = container.querySelector('svg')
        expect(svg).toBeInTheDocument()
        expect(svg).toHaveAttribute('aria-hidden', 'true')
      },
    )
  })

  describe('FileDropzone', () => {
    it('renders visible label, local processing badge, and triggers onFileSelect via file input', () => {
      const onFileSelect = vi.fn()
      const { container } = render(<FileDropzone onFileSelect={onFileSelect} />)

      expect(screen.getByText('File Sertifikat (PDF, PNG, atau JPG)')).toBeInTheDocument()
      expect(
        screen.getByText('Diproses 100% di browser · Maks 10 MB · PDF/PNG/JPG'),
      ).toBeInTheDocument()

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      expect(input).toBeInTheDocument()

      const file = new File(['%PDF-1.7'], 'sertifikat.pdf', { type: 'application/pdf' })
      fireEvent.change(input, { target: { files: [file] } })

      expect(onFileSelect).toHaveBeenCalledTimes(1)
      expect(onFileSelect).toHaveBeenCalledWith(file)
    })

    it('accepts drag-and-drop files and handles hashing, error, and ready states', () => {
      const onFileSelect = vi.fn()
      const onClear = vi.fn()
      const { rerender } = render(<FileDropzone onFileSelect={onFileSelect} status="idle" />)

      const dropzone = screen.getByTestId('file-dropzone-area')
      const droppedFile = new File(['png-bytes'], 'badge.png', { type: 'image/png' })
      fireEvent.dragOver(dropzone)
      expect(dropzone).toHaveAttribute('data-dragging', 'true')

      fireEvent.drop(dropzone, { dataTransfer: { files: [droppedFile] } })
      expect(dropzone).toHaveAttribute('data-dragging', 'false')
      expect(onFileSelect).toHaveBeenCalledWith(droppedFile)

      rerender(
        <FileDropzone
          onFileSelect={onFileSelect}
          fileName="badge.png"
          fileSize={2048}
          status="hashing"
        />,
      )
      expect(screen.getByText('Menghitung SHA-256 di browser...')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /ganti file/i })).toHaveAttribute(
        'aria-busy',
        'true',
      )

      rerender(
        <FileDropzone
          onFileSelect={onFileSelect}
          onClear={onClear}
          fileName="badge.png"
          fileSize={2048}
          status="ready"
        />,
      )
      expect(screen.getByText('badge.png')).toBeInTheDocument()
      expect(screen.getByText('2.0 KB')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: /hapus file terpilih/i }))
      expect(onClear).toHaveBeenCalledTimes(1)

      rerender(
        <FileDropzone
          onFileSelect={onFileSelect}
          status="error"
          error="Ukuran file melebihi batas maksimal 10 MB."
        />,
      )
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Ukuran file melebihi batas maksimal 10 MB.',
      )
    })
  })

  describe('ProofInspector', () => {
    beforeEach(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockResolvedValue(undefined) },
      })
    })

    it('renders cryptographic fields, copies SHA-256 hash, and builds explorer links', async () => {
      render(
        <ProofInspector
          documentHash={SAMPLE_HASH}
          certificateId={12n}
          issuerAddress={SAMPLE_ADDRESS}
          contractAddress={SAMPLE_CONTRACT}
          blockNumber={4201n}
          txHash={SAMPLE_TX_HASH}
          explorerUrl="https://sepolia.etherscan.io"
        />,
      )

      expect(screen.getByText(SAMPLE_HASH)).toBeInTheDocument()
      expect(screen.getByText('#12')).toBeInTheDocument()
      expect(screen.getByText('4201')).toBeInTheDocument()

      const copyButton = screen.getByRole('button', { name: /salin hash/i })
      fireEvent.click(copyButton)

      await waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(SAMPLE_HASH)
        expect(screen.getByRole('button', { name: /tersalin/i })).toBeInTheDocument()
      })

      const txLink = screen.getByRole('link', { name: /block explorer/i })
      expect(txLink).toHaveAttribute('href', `https://sepolia.etherscan.io/tx/${SAMPLE_TX_HASH}`)
      expect(txLink).toHaveAttribute('target', '_blank')
      expect(txLink).toHaveAttribute('rel', 'noopener noreferrer')
    })

    it('omits external explorer links when explorerUrl is undefined', () => {
      render(
        <ProofInspector
          documentHash={SAMPLE_HASH}
          issuerAddress={SAMPLE_ADDRESS}
          txHash={SAMPLE_TX_HASH}
        />,
      )

      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
  })

  describe('QrCodeViewer', () => {
    beforeEach(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockResolvedValue(undefined) },
      })
    })

    it('lazy-loads QRCodeSVG in white quiet zone and supports SVG, PNG, and link copy', async () => {
      const createObjectURL = vi.fn(() => 'blob:mock-qr')
      const revokeObjectURL = vi.fn()
      vi.stubGlobal('URL', {
        ...URL,
        createObjectURL,
        revokeObjectURL,
      })

      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

      const mockCtx = {
        fillStyle: '',
        fillRect: vi.fn(),
        drawImage: vi.fn(),
      }
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
        mockCtx as unknown as CanvasRenderingContext2D,
      )
      vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
        'data:image/png;base64,MOCK',
      )

      class MockImage {
        onload: (() => void) | null = null
        onerror: (() => void) | null = null
        set src(_value: string) {
          this.onload?.()
        }
      }
      vi.stubGlobal('Image', MockImage)

      render(<QrCodeViewer value="https://certiproof.local/verify?id=42" certificateId={42n} />)

      const qrSvg = await screen.findByRole('img', { name: /qr code verifikasi sertifikat/i })
      expect(qrSvg).toBeInTheDocument()

      const quietZone = screen.getByTestId('qr-quiet-zone')
      expect(quietZone.className).toContain('bg-[#ffffff]')
      expect(quietZone.className).toContain('p-4')

      fireEvent.click(screen.getByRole('button', { name: /unduh svg/i }))
      expect(createObjectURL).toHaveBeenCalledTimes(1)
      expect(clickSpy).toHaveBeenCalledTimes(1)
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-qr')

      fireEvent.click(screen.getByRole('button', { name: /unduh png/i }))
      expect(mockCtx.fillRect).toHaveBeenCalled()
      expect(mockCtx.drawImage).toHaveBeenCalled()
      expect(clickSpy).toHaveBeenCalledTimes(2)

      fireEvent.click(screen.getByRole('button', { name: /salin tautan verifikasi/i }))
      await waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
          'https://certiproof.local/verify?id=42',
        )
        expect(screen.getByRole('button', { name: /tautan tersalin/i })).toBeInTheDocument()
      })
    })
  })

  describe('TxStepper', () => {
    it('renders 4-phase issuance steps and reflects running, error, and success states', () => {
      const { rerender } = render(
        <TxStepper
          activeStepIndex={2}
          status="running"
          statusMessage="Menunggu konfirmasi tanda tangan di Wallet..."
        />,
      )

      expect(screen.getByText('1. Hashing Lokal (Browser)')).toBeInTheDocument()
      expect(screen.getByText('2. Pra-cek Duplikasi (RPC Read)')).toBeInTheDocument()
      expect(screen.getByText('3. Persetujuan Wallet')).toBeInTheDocument()
      expect(screen.getByText('4. Konfirmasi Blok')).toBeInTheDocument()

      const items = screen.getAllByRole('listitem')
      expect(items[0]).toHaveAttribute('data-step-state', 'done')
      expect(items[1]).toHaveAttribute('data-step-state', 'done')
      expect(items[2]).toHaveAttribute('data-step-state', 'active')
      expect(items[2]).toHaveAttribute('aria-current', 'step')
      expect(items[3]).toHaveAttribute('data-step-state', 'pending')
      expect(screen.getByTestId('tx-stepper-message')).toHaveTextContent(
        'Menunggu konfirmasi tanda tangan di Wallet...',
      )

      rerender(<TxStepper activeStepIndex={2} status="error" errorStepIndex={2} />)
      expect(screen.getAllByRole('listitem')[2]).toHaveAttribute('data-step-state', 'error')

      rerender(<TxStepper steps={SIMPLE_TX_STEPS} activeStepIndex={1} status="success" />)
      const simpleItems = screen.getAllByRole('listitem')
      expect(simpleItems).toHaveLength(2)
      expect(simpleItems[0]).toHaveAttribute('data-step-state', 'done')
      expect(simpleItems[1]).toHaveAttribute('data-step-state', 'done')
    })
  })

  describe('ErrorBanner', () => {
    it('renders error and warning recovery states with working callbacks', () => {
      const onRetry = vi.fn()
      const onSwitchNetwork = vi.fn()
      const onDismiss = vi.fn()

      const { rerender } = render(
        <ErrorBanner
          title="Jaringan Salah"
          message="Jaringan Wallet tidak sesuai dengan Sepolia."
          code="WRONG_CHAIN"
          onSwitchNetwork={onSwitchNetwork}
          onRetry={onRetry}
          onDismiss={onDismiss}
        />,
      )

      const alert = screen.getByRole('alert')
      expect(alert).toHaveAttribute('data-tone', 'warning')
      expect(alert).toHaveTextContent('Jaringan Wallet tidak sesuai dengan Sepolia.')

      fireEvent.click(screen.getByRole('button', { name: /pindah jaringan/i }))
      fireEvent.click(screen.getByRole('button', { name: /coba lagi/i }))
      fireEvent.click(screen.getByRole('button', { name: /tutup pesan error/i }))

      expect(onSwitchNetwork).toHaveBeenCalledTimes(1)
      expect(onRetry).toHaveBeenCalledTimes(1)
      expect(onDismiss).toHaveBeenCalledTimes(1)

      rerender(
        <ErrorBanner
          message="Koneksi ke node RPC blockchain gagal."
          code="RPC_NETWORK_ERROR"
          onRetry={onRetry}
        />,
      )
      expect(screen.getByRole('alert')).toHaveAttribute('data-tone', 'error')
    })
  })

  describe('ThemeToggle & Dual-Shell Chrome', () => {
    beforeEach(() => {
      window.localStorage.clear()
      document.documentElement.classList.add('dark')
    })

    it('defaults to dark mode and toggles between dark and light mode', () => {
      render(<ThemeToggle />)

      const toggle = screen.getByTestId('theme-toggle')
      expect(toggle).toHaveAttribute('data-theme', 'dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)

      fireEvent.click(toggle)
      expect(toggle).toHaveAttribute('data-theme', 'light')
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

      fireEvent.click(toggle)
      expect(toggle).toHaveAttribute('data-theme', 'dark')
      expect(document.documentElement.classList.contains('dark')).toBe(true)
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    })

    it('renders PublicShell without wallet CTA and PortalShell with ThemeToggle', () => {
      const { rerender } = render(
        <PublicShell networkLabel="Anvil · 31337">
          <p>Isi verifikasi</p>
        </PublicShell>,
      )

      expect(screen.getByTestId('theme-toggle')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /wallet/i })).not.toBeInTheDocument()

      rerender(
        <PortalShell>
          <p>Isi portal</p>
        </PortalShell>,
      )

      expect(screen.getByTestId('theme-toggle')).toBeInTheDocument()
      expect(screen.getByTestId('wallet-connect-button')).toBeInTheDocument()
    })
  })
})
