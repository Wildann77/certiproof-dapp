import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Copy,
  Database,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { m } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { PublicShell } from '@/components/layout/PublicShell'
import { Button } from '@/components/ui/button'
import {
  getExplorerAddressUrl,
  getGatewayConfig,
  type PublicGatewayPort,
} from '@/lib/gateway/public'
import {
  usePublicRegistryStats,
  type VerifyGatewayConfig,
  type VerifyMode,
} from './useVerifyCertificate'
import { VerificationWorkbench } from './VerificationWorkbench'

export interface VerifySearch {
  readonly id?: string
  readonly tab?: VerifyMode
}

export interface PublicVerifyPageProps {
  readonly search: VerifySearch
  readonly onSearchChange?: (updater: (prev: VerifySearch) => VerifySearch) => void
  readonly gateway?: PublicGatewayPort
  readonly config?: VerifyGatewayConfig
}

/**
 * Validates runtime URL query parameters (`?id=`, `?tab=`) for public verification routes.
 * Malformed `id` strings are preserved so the workbench renders inline feedback instead of failing the route.
 */
export function validateVerifySearch(search: Record<string, unknown>): VerifySearch {
  const rawId = search.id
  const normalizedId =
    typeof rawId === 'string' || typeof rawId === 'number' || typeof rawId === 'bigint'
      ? String(rawId).trim()
      : ''

  const rawTab = search.tab
  const normalizedTab: VerifyMode | undefined =
    rawTab === 'file' || rawTab === 'id' ? rawTab : undefined

  return {
    ...(normalizedId.length > 0 ? { id: normalizedId } : {}),
    ...(normalizedTab ? { tab: normalizedTab } : {}),
  }
}

function formatTargetNetworkLabel(chainId: VerifyGatewayConfig['chainId']): string {
  return chainId === 31337 ? 'Anvil · 31337' : 'Sepolia · 11155111'
}

function resolvePublicConfig(config?: VerifyGatewayConfig | null): VerifyGatewayConfig | null {
  if (config) return config
  try {
    return getGatewayConfig()
  } catch {
    return null
  }
}

function truncateAddress(address: string): string {
  if (address.length <= 14) return address
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

const FEATURE_CARDS = [
  {
    image: '/images/feature-local-hash.jpg',
    imageAlt: 'Ilustrasi 3D browser gelap dengan gembok kaca coral dan perisai hijau',
    title: '100% Hash Lokal di Browser',
    description:
      'Sertifikat tidak pernah diunggah. Hanya hash SHA-256 yang diperiksa secara lokal.',
  },
  {
    image: '/images/feature-uups-proxy.jpg',
    imageAlt: 'Ilustrasi 3D prisma smart contract dengan tiga kubus blockchain',
    title: 'Registry Imutabel UUPS Proxy',
    description:
      'Data tersimpan permanen di blockchain melalui smart contract UUPS yang terverifikasi.',
  },
  {
    image: '/images/feature-qr-explorer.jpg',
    imageAlt: 'Ilustrasi 3D pemindaian QR code dengan garis laser coral dan centang hijau',
    title: 'QR Instan & Bukti Explorer',
    description:
      'Scan QR untuk akses instan ke status validasi dan bukti on-chain di Block Explorer.',
  },
] as const

const FLOWCHART_STEPS = [
  { step: '01', label: 'Dokumen Fisik/Digital', detail: 'PDF, PNG, atau JPG di perangkat Anda' },
  {
    step: '02',
    label: 'Browser SHA-256 Hash',
    detail: 'Digest bytes32 dihitung lokal (0 byte upload)',
  },
  {
    step: '03',
    label: 'Smart Contract Verification',
    detail: 'Panggilan view ke ERC1967Proxy tanpa Wallet',
  },
  {
    step: '04',
    label: 'On-Chain Proof (Valid/Expired/Revoked)',
    detail: 'Hasil status deterministik & bukti Explorer',
  },
] as const

const SOLIDITY_LINES = [
  {
    id: 'l1',
    tokens: [{ id: 't1', text: '// SPDX-License-Identifier: MIT', cls: 'text-[#a09d96]' }],
  },
  {
    id: 'l2',
    tokens: [
      { id: 't1', text: 'pragma solidity ', cls: 'text-[#d96a43]' },
      { id: 't2', text: '^0.8.28;', cls: 'text-[#e8a55a]' },
    ],
  },
  { id: 'l3', tokens: [] },
  {
    id: 'l4',
    tokens: [
      { id: 't1', text: 'contract ', cls: 'text-[#d96a43]' },
      { id: 't2', text: 'CertificateRegistry ', cls: 'text-[#faf9f5]' },
      { id: 't3', text: 'is ', cls: 'text-[#d96a43]' },
      { id: 't4', text: 'CertificateRegistryBase ', cls: 'text-[#4ade80]' },
      { id: 't5', text: '{', cls: 'text-[#a09d96]' },
    ],
  },
  {
    id: 'l5',
    tokens: [
      { id: 't1', text: '  function ', cls: 'text-[#d96a43]' },
      { id: 't2', text: 'verifyByHash', cls: 'text-[#f07c56]' },
      { id: 't3', text: '(bytes32 documentHash)', cls: 'text-[#d4d0c7]' },
    ],
  },
  {
    id: 'l6',
    tokens: [
      { id: 't1', text: '    external view returns ', cls: 'text-[#a09d96]' },
      { id: 't2', text: '(CertificateStatus, Certificate memory)', cls: 'text-[#4ade80]' },
    ],
  },
  { id: 'l7', tokens: [{ id: 't1', text: '  {', cls: 'text-[#a09d96]' }] },
  {
    id: 'l8',
    tokens: [
      { id: 't1', text: '    CertificateRegistryStorage ', cls: 'text-[#e8a55a]' },
      { id: 't2', text: 'storage $ = _getStorage();', cls: 'text-[#faf9f5]' },
    ],
  },
  {
    id: 'l9',
    tokens: [
      {
        id: 't1',
        text: '    uint256 id = $.hashToCertificateId[documentHash];',
        cls: 'text-[#d4d0c7]',
      },
    ],
  },
  {
    id: 'l10',
    tokens: [
      { id: 't1', text: '    return ', cls: 'text-[#d96a43]' },
      { id: 't2', text: '_evaluateCertificate($.certificates[id]);', cls: 'text-[#faf9f5]' },
    ],
  },
  { id: 'l11', tokens: [{ id: 't1', text: '  }', cls: 'text-[#a09d96]' }] },
  { id: 'l12', tokens: [{ id: 't1', text: '}', cls: 'text-[#a09d96]' }] },
] as const

const SOLIDITY_PLAIN_TEXT = SOLIDITY_LINES.map((line) =>
  line.tokens.map((token) => token.text).join(''),
).join('\n')

function RevealSection({
  children,
  className,
  delay = 0,
}: {
  readonly children: ReactNode
  readonly className?: string
  readonly delay?: number
}) {
  const canObserve = typeof IntersectionObserver !== 'undefined'

  return (
    <m.div
      initial={canObserve ? { y: 14 } : false}
      whileInView={canObserve ? { y: 0 } : undefined}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.35, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </m.div>
  )
}

/**
 * Public landing & verification experience featuring Cryptographic Dark + Warm Cream Light themes,
 * translucent floating navbar, live registry stats, 3D visual assets, workbench, showcase, and footer.
 */
export function PublicVerifyPage({
  search,
  onSearchChange,
  gateway,
  config,
}: PublicVerifyPageProps) {
  const resolvedConfig = resolvePublicConfig(config)
  const networkLabel = resolvedConfig ? formatTargetNetworkLabel(resolvedConfig.chainId) : undefined
  const stats = usePublicRegistryStats({ gateway, config: resolvedConfig ?? undefined })

  const workbenchRef = useRef<HTMLElement | null>(null)
  const hasAutoScrolledRef = useRef(false)
  const hasInitialId = Boolean(search.id)
  const [copiedCode, setCopiedCode] = useState(false)

  useEffect(() => {
    if (!hasInitialId || hasAutoScrolledRef.current) return
    hasAutoScrolledRef.current = true
    const target = workbenchRef.current
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [hasInitialId])

  useEffect(() => {
    if (!copiedCode) return
    const timer = window.setTimeout(() => setCopiedCode(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedCode])

  const handleCopySolidity = async () => {
    if (!navigator.clipboard?.writeText) return
    try {
      await navigator.clipboard.writeText(SOLIDITY_PLAIN_TEXT)
      setCopiedCode(true)
    } catch {
      // Clipboard unavailable; fail silently without breaking UI.
    }
  }

  const contractExplorerUrl =
    resolvedConfig?.explorerUrl && resolvedConfig.contractAddress
      ? getExplorerAddressUrl(resolvedConfig.explorerUrl, resolvedConfig.contractAddress)
      : null

  const formattedTotal =
    stats.totalCertificates !== null ? `${stats.totalCertificates.toString()} Sertifikat` : null
  const formattedBlock =
    stats.blockNumber !== null ? `Block #${stats.blockNumber.toLocaleString('en-US')}` : null

  return (
    <PublicShell
      networkLabel={networkLabel}
      networkStatus={stats.status === 'offline' ? 'offline' : 'connected'}
      explorerUrl={resolvedConfig?.explorerUrl}
      fullBleed
    >
      {/* 1. Hero Section (2 Columns) */}
      <section className="relative mx-auto max-w-[1200px] px-4 py-12 sm:px-6 lg:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-primary/12 blur-3xl dark:bg-primary/15"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-12 right-1/6 h-72 w-72 rounded-full bg-emerald/10 blur-3xl"
        />

        <div className="relative">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Kolom Kiri */}
            <m.div
              initial={{ y: 10 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="flex min-w-0 flex-col gap-6 lg:col-span-6"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-surface/85 px-3.5 py-1.5 text-xs font-medium tracking-[0.06em] text-ink uppercase shadow-[0_0_20px_rgba(217,106,67,0.12)]">
                  <span
                    className="size-2 animate-pulse rounded-full bg-emerald shadow-[0_0_8px_var(--emerald-glow)]"
                    aria-hidden="true"
                  />
                  <span>✦ Decentralized Cryptographic Verification</span>
                </span>
                {networkLabel && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-soft px-3 py-1 text-xs font-medium text-muted-ink xl:hidden">
                    <span className="size-1.5 rounded-full bg-emerald" aria-hidden="true" />
                    {networkLabel}
                  </span>
                )}
              </div>

              <h1 className="font-display text-[36px] leading-[1.05] font-normal tracking-[-0.025em] text-ink sm:text-[52px] lg:text-[64px]">
                Buktikan keaslian{' '}
                <span className="text-accent dark:text-primary dark:drop-shadow-[0_0_24px_rgba(217,106,67,0.35)]">
                  sertifikat
                </span>{' '}
                secara instan.
              </h1>

              <p className="max-w-[52ch] text-base leading-[1.6] text-body">
                Platform verifikasi sertifikat berbasis blockchain tanpa pihak ketiga. Instan, tanpa
                unggah file ke server, 100% aman di browser Anda.
              </p>

              {/* Real-time On-Chain Stats Pill */}
              <ul
                aria-label="Statistik jaringan dan registrasi on-chain"
                className="flex flex-wrap items-center gap-2.5"
              >
                <li className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 text-xs font-medium text-ink">
                  <Database className="size-3.5 text-primary" aria-hidden="true" />
                  <span className="tabular-nums">
                    {formattedTotal
                      ? `Tercatat On-Chain: ${formattedTotal}`
                      : stats.status === 'offline'
                        ? 'RPC Offline · Mode Lokal'
                        : 'Registry UUPS · Read-Only'}
                  </span>
                </li>

                {formattedBlock && (
                  <li className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3.5 py-1.5 font-mono text-xs text-emerald">
                    <span
                      className="size-1.5 rounded-full bg-emerald shadow-[0_0_8px_var(--emerald-glow)]"
                      aria-hidden="true"
                    />
                    <span>{formattedBlock}</span>
                  </li>
                )}

                <li className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-soft px-3.5 py-1.5 text-xs font-medium text-muted-ink">
                  <Lock className="size-3.5 text-accent" aria-hidden="true" />
                  <span>0 Byte Diunggah</span>
                </li>
              </ul>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg" className="rounded-full px-6">
                  <a href="#workbench">
                    <span>Mulai Verifikasi</span>
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </a>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="rounded-full bg-surface/40 px-6 backdrop-blur-sm"
                >
                  <a href="#cara-kerja">Pelajari Cara Kerja</a>
                </Button>
              </div>
            </m.div>

            {/* Kolom Kanan — Visual 3D & Glassmorphism */}
            <div className="min-w-0 lg:col-span-6">
              <m.div
                animate={{ y: [0, -8, 0] }}
                transition={{
                  duration: 6,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: 'easeInOut',
                }}
                className="relative overflow-hidden rounded-2xl border border-[#2e2b27] bg-[#161514] p-3 text-[#faf9f5] shadow-[0_24px_64px_rgba(0,0,0,0.45)]"
              >
                <div className="relative overflow-hidden rounded-xl border border-[#2e2b27] bg-[#0b0a09]">
                  <img
                    src="/images/hero-verification-3d.jpg"
                    alt="Visualisasi 3D sertifikat digital bersegel holografis dan node blockchain"
                    width={1200}
                    height={1200}
                    decoding="async"
                    className="aspect-[4/3] w-full object-cover object-center sm:aspect-square lg:aspect-[5/4]"
                  />

                  {/* Top Hash Indicator Overlay */}
                  <div className="absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2e2b27] bg-[#0e0d0c]/85 px-3 py-1 font-mono text-[11px] text-[#faf9f5] backdrop-blur-md">
                      <Sparkles className="size-3 text-[#d96a43]" aria-hidden="true" />
                      <span>SHA-256: 8f4c7a...2b9d</span>
                    </span>
                    <span className="rounded-full border border-[#2e2b27] bg-[#0e0d0c]/80 px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] text-[#a09d96] uppercase backdrop-blur-md">
                      Pratinjau Kriptografis
                    </span>
                  </div>

                  {/* Bottom On-Chain Status Badge */}
                  <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#4ade80]/35 bg-[#0e0d0c]/88 px-3.5 py-2.5 backdrop-blur-md">
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2 rounded-full bg-[#4ade80] shadow-[0_0_10px_#3bd882]"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs font-medium text-[#4ade80]">
                        ✓ VERIFIED ON-CHAIN
                      </span>
                    </div>
                    <span className="font-mono text-xs text-[#d4d0c7]">
                      {formattedBlock ?? 'ERC1967Proxy · UUPS'}
                    </span>
                  </div>
                </div>
              </m.div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Workbench Section (#workbench) */}
      <section
        id="workbench"
        ref={workbenchRef}
        className="scroll-mt-24 border-y border-border bg-surface-soft/50 py-16 lg:py-24"
      >
        <RevealSection className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 sm:px-6">
          <div className="flex flex-col gap-3">
            <p className="text-xs font-medium tracking-[0.08em] text-accent uppercase">
              PUBLIC VERIFICATION WORKBENCH
            </p>
            <h2 className="font-display text-[32px] leading-[1.1] font-normal tracking-[-0.02em] text-ink sm:text-[48px]">
              Pusat Verifikasi Sertifikat
            </h2>
            <p className="max-w-[62ch] text-base leading-[1.55] text-body">
              Pilih metode verifikasi dokumen secara real-time. Unggah file untuk memeriksa
              kecocokan byte SHA-256 atau masukkan Certificate ID hasil pindai QR Code.
            </p>
          </div>

          <VerificationWorkbench
            initialCertificateId={search.id}
            initialTab={search.tab}
            gateway={gateway}
            config={resolvedConfig ?? undefined}
            onTabChange={(nextTab) => {
              onSearchChange?.((prev) =>
                prev.id ? { ...prev, tab: nextTab } : nextTab === 'id' ? { tab: 'id' } : {},
              )
            }}
            onIdSubmit={(certificateId) => {
              onSearchChange?.(() => ({ tab: 'id', id: certificateId.toString() }))
            }}
            onIdReset={() => {
              onSearchChange?.((prev) => (prev.tab ? { tab: prev.tab } : {}))
            }}
          />
        </RevealSection>
      </section>

      {/* 3. Three-Up Feature Cards (#cara-kerja) */}
      <section
        id="cara-kerja"
        className="scroll-mt-24 mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24"
      >
        <RevealSection>
          <div className="mb-10 flex flex-col gap-3">
            <p className="text-xs font-medium tracking-[0.08em] text-accent uppercase">
              CARA KERJA
            </p>
            <h2 className="font-display text-[32px] leading-[1.1] font-normal tracking-[-0.02em] text-ink sm:text-[48px]">
              Dirancang untuk integritas tanpa perantara
            </h2>
            <p className="max-w-[54ch] text-base leading-[1.55] text-body">
              Keamanan kriptografis modern tanpa kompromi.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {FEATURE_CARDS.map((card) => (
              <m.article
                key={card.title}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="group flex flex-col gap-5 rounded-2xl border border-border bg-surface/85 p-6 shadow-xs backdrop-blur-sm transition-[border-color,box-shadow] duration-200 hover:border-primary/50 hover:shadow-[0_12px_36px_rgba(217,106,67,0.12)] sm:p-7"
              >
                <div className="overflow-hidden rounded-xl border border-[#2e2b27] bg-[#0b0a09]">
                  <img
                    src={card.image}
                    alt={card.imageAlt}
                    width={720}
                    height={720}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="text-lg font-medium leading-[1.4] text-ink">{card.title}</h3>
                  <p className="text-sm leading-relaxed text-body">{card.description}</p>
                </div>
              </m.article>
            ))}
          </div>
        </RevealSection>
      </section>

      {/* 4. Smart Contract Showcase (#arsitektur) */}
      <section
        id="arsitektur"
        className="scroll-mt-24 border-y border-border bg-surface-dark py-16 text-on-dark lg:py-24"
      >
        <RevealSection className="mx-auto max-w-[1200px] px-4 sm:px-6">
          <div className="mb-10 flex flex-col gap-2.5">
            <p className="text-xs font-medium tracking-[0.08em] text-coral uppercase">
              ARSITEKTUR ON-CHAIN
            </p>
            <h2 className="font-display text-[32px] leading-[1.1] font-normal tracking-[-0.02em] text-on-dark sm:text-[42px]">
              Alur Verifikasi Kriptografis
            </h2>
            <p className="max-w-[58ch] text-sm leading-relaxed text-on-dark-soft sm:text-base">
              Empat tahapan deterministik dari dokumen lokal hingga bukti imutabel pada Smart
              Contract UUPS.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
            {/* Kolom Kiri — Alur 4 Tahap Tanpa Gambar */}
            <ol className="flex flex-col justify-between gap-3 lg:col-span-5">
              {FLOWCHART_STEPS.map((item, idx) => {
                const isFinalStep = idx === FLOWCHART_STEPS.length - 1
                return (
                  <li key={item.step} className="relative flex flex-col">
                    <div
                      className={
                        isFinalStep
                          ? 'flex items-start gap-3.5 rounded-xl border border-[#4ade80]/45 bg-[#102819]/75 p-4 shadow-[0_0_24px_rgba(74,222,128,0.12)]'
                          : 'flex items-start gap-3.5 rounded-xl border border-surface-dark-elevated bg-surface-dark-soft/95 p-4 transition-colors hover:border-coral/40'
                      }
                    >
                      <span
                        className={
                          isFinalStep
                            ? 'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#4ade80]/50 bg-[#4ade80]/15 font-mono text-xs font-semibold text-[#4ade80]'
                            : 'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-coral/40 bg-coral/15 font-mono text-xs font-semibold text-coral'
                        }
                      >
                        {item.step}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={
                            isFinalStep
                              ? 'text-sm font-medium text-[#4ade80]'
                              : 'text-sm font-medium text-on-dark'
                          }
                        >
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-on-dark-soft">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                    {!isFinalStep && (
                      <div aria-hidden="true" className="flex justify-center py-0.5">
                        <span className="h-2.5 w-px bg-gradient-to-b from-coral/60 to-coral/20" />
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>

            {/* Kolom Kanan — Solidity Code Editor */}
            <div className="flex min-w-0 lg:col-span-7">
              <div className="flex w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#2e2b27] bg-[#0b0a09] shadow-[0_20px_56px_rgba(0,0,0,0.45)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2e2b27] bg-[#12110f] px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center gap-1.5" aria-hidden="true">
                      <span className="size-2.5 rounded-full bg-[#e06c6c]/75" />
                      <span className="size-2.5 rounded-full bg-[#e8a55a]/75" />
                      <span className="size-2.5 rounded-full bg-[#4ade80]/75" />
                    </div>
                    <span className="font-mono text-xs text-[#faf9f5]">
                      CertificateRegistry.sol
                    </span>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    onClick={() => void handleCopySolidity()}
                    className="min-h-8 rounded-md border border-[#2e2b27] bg-[#1c1a17] px-3 text-xs text-[#faf9f5] shadow-none hover:border-[#d96a43]/60 hover:bg-[#252320] hover:text-[#faf9f5]"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="size-3.5 text-[#4ade80]" aria-hidden="true" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5 text-[#d96a43]" aria-hidden="true" />
                        <span>Salin Kode</span>
                      </>
                    )}
                  </Button>
                </div>

                <section
                  aria-label="Kode Solidity CertificateRegistry"
                  // biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable code region requires keyboard focusability (WCAG 2.1.1 / axe scrollable-region-focusable).
                  tabIndex={0}
                  className="flex flex-1 items-center overflow-x-auto p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 sm:p-6"
                >
                  <pre className="w-full font-mono text-[12px] leading-[1.7] sm:text-[13px]">
                    <code>
                      {SOLIDITY_LINES.map((line, index) => (
                        <div key={line.id} className="flex gap-4">
                          <span
                            aria-hidden="true"
                            className="w-5 shrink-0 select-none text-right text-[#8c8880]"
                          >
                            {index + 1}
                          </span>
                          <span className="whitespace-pre">
                            {line.tokens.length === 0
                              ? ' '
                              : line.tokens.map((tok) => (
                                  <span key={tok.id} className={tok.cls}>
                                    {tok.text}
                                  </span>
                                ))}
                          </span>
                        </div>
                      ))}
                    </code>
                  </pre>
                </section>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#2e2b27] bg-[#12110f] px-4 py-3 text-xs sm:px-5">
                  <div className="flex items-center gap-2 font-mono text-[#4ade80]">
                    <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                    <span>
                      ✓ Verified Contract:{' '}
                      {resolvedConfig?.contractAddress
                        ? truncateAddress(resolvedConfig.contractAddress)
                        : 'ERC1967Proxy (UUPS)'}
                    </span>
                  </div>

                  {contractExplorerUrl ? (
                    <a
                      href={contractExplorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#d96a43] transition-colors hover:text-[#f07c56]"
                    >
                      <span>Lihat di Explorer</span>
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#a09d96]">
                      <Layers className="size-3.5" aria-hidden="true" />
                      <span>ERC-7201 Namespaced</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </RevealSection>
      </section>

      {/* 5. Callout Banner */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <RevealSection>
          <div className="relative overflow-hidden rounded-2xl border border-primary/40 bg-[#0b0a09] p-8 text-[#faf9f5] shadow-[0_24px_64px_rgba(217,106,67,0.18)] sm:p-12">
            <img
              src="/images/callout-banner-bg.jpg"
              alt=""
              aria-hidden="true"
              width={1440}
              height={617}
              loading="lazy"
              decoding="async"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-65"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0d0c]/92 via-[#0e0d0c]/82 to-[#d96a43]/30"
            />

            <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="flex flex-col gap-2.5">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium tracking-[0.06em] text-[#faf9f5] uppercase backdrop-blur-sm">
                  <Sparkles className="size-3.5 text-[#f07c56]" aria-hidden="true" />
                  <span>Issuer Onboarding</span>
                </span>
                <h2 className="font-display text-[28px] leading-[1.18] font-normal tracking-[-0.015em] text-[#faf9f5] sm:text-[36px]">
                  Ingin Menerbitkan Sertifikat Digital?
                </h2>
                <p className="max-w-[54ch] text-sm leading-relaxed text-[#d4d0c7] sm:text-base">
                  Bergabung sebagai official issuer dan terbitkan sertifikat digital yang tidak
                  dapat dipalsukan.
                </p>
              </div>

              <Button
                asChild
                size="lg"
                className="shrink-0 rounded-full border border-white/30 bg-white/15 px-6 text-[#faf9f5] shadow-[0_8px_28px_rgba(0,0,0,0.3)] backdrop-blur-md hover:border-white/50 hover:bg-white/25 hover:text-[#ffffff] hover:shadow-[0_0_28px_rgba(255,255,255,0.28)]"
              >
                <a href="/issuer">
                  <span>Buka Portal Issuer</span>
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </a>
              </Button>
            </div>
          </div>
        </RevealSection>
      </section>
    </PublicShell>
  )
}
