import { Check, Copy, Download } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const LazyQRCodeSVG = lazy(() => import('qrcode.react').then((mod) => ({ default: mod.QRCodeSVG })))

export interface QrCodeViewerProps {
  readonly value: string
  readonly certificateId?: bigint | string
  readonly size?: number
  readonly title?: string
  readonly className?: string
}

const QUIET_ZONE_PX = 16

function triggerDownload(href: string, fileName: string) {
  const link = document.createElement('a')
  link.href = href
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

function createSvgBlobUrl(svgElement: SVGSVGElement): string {
  const cloned = svgElement.cloneNode(true) as SVGSVGElement
  if (!cloned.getAttribute('xmlns')) {
    cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  }
  const xml = new XMLSerializer().serializeToString(cloned)
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  return URL.createObjectURL(blob)
}

/** Lazy-loaded QR Code card with a >=16px white quiet zone and SVG/PNG/link export actions. */
export function QrCodeViewer({
  value,
  certificateId,
  size = 192,
  title = 'QR Code Verifikasi Sertifikat',
  className,
}: QrCodeViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  const fileBaseName =
    certificateId !== undefined ? `certiproof-${certificateId.toString()}` : 'certiproof-qr'

  useEffect(() => {
    if (!copiedLink) return
    const timer = window.setTimeout(() => setCopiedLink(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedLink])

  const getSvgElement = (): SVGSVGElement | null => {
    return containerRef.current?.querySelector('svg') ?? null
  }

  const handleDownloadSvg = () => {
    const svg = getSvgElement()
    if (!svg) return
    const url = createSvgBlobUrl(svg)
    try {
      triggerDownload(url, `${fileBaseName}.svg`)
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  const handleDownloadPng = () => {
    const svg = getSvgElement()
    if (!svg) return
    const svgUrl = createSvgBlobUrl(svg)
    const image = new Image()

    image.onload = () => {
      try {
        const totalSize = size + QUIET_ZONE_PX * 2
        const canvas = document.createElement('canvas')
        canvas.width = totalSize
        canvas.height = totalSize
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, totalSize, totalSize)
        ctx.drawImage(image, QUIET_ZONE_PX, QUIET_ZONE_PX, size, size)
        const pngUrl = canvas.toDataURL('image/png')
        triggerDownload(pngUrl, `${fileBaseName}.png`)
      } finally {
        URL.revokeObjectURL(svgUrl)
      }
    }

    image.onerror = () => {
      URL.revokeObjectURL(svgUrl)
    }

    image.src = svgUrl
  }

  const handleCopyLink = async () => {
    if (!navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(value)
      setCopiedLink(true)
    } catch {
      // Ignore clipboard permission failures gracefully.
    }
  }

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-4 rounded-lg border border-border bg-canvas p-6',
        className,
      )}
    >
      <div
        ref={containerRef}
        data-testid="qr-quiet-zone"
        className="rounded-md border border-border-soft bg-[#ffffff] p-4"
      >
        <Suspense
          fallback={
            <div
              role="status"
              aria-label="Memuat QR Code"
              style={{ width: size, height: size }}
              className="flex items-center justify-center bg-surface-soft text-xs text-muted-ink"
            >
              Memuat QR...
            </div>
          }
        >
          <LazyQRCodeSVG
            value={value}
            size={size}
            level="M"
            bgColor="#ffffff"
            fgColor="#141413"
            title={title}
            role="img"
            aria-label={title}
          />
        </Suspense>
      </div>

      <div className="flex w-full flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button type="button" variant="secondary" onClick={handleDownloadSvg}>
            <Download aria-hidden="true" />
            Unduh SVG
          </Button>
          <Button type="button" variant="secondary" onClick={handleDownloadPng}>
            <Download aria-hidden="true" />
            Unduh PNG
          </Button>
        </div>

        <Button type="button" variant="outline" onClick={handleCopyLink} className="w-full">
          {copiedLink ? (
            <>
              <Check className="text-success" aria-hidden="true" />
              <span>Tautan Tersalin</span>
            </>
          ) : (
            <>
              <Copy aria-hidden="true" />
              <span>Salin Tautan Verifikasi</span>
            </>
          )}
        </Button>
      </div>
    </div>
  )
}
