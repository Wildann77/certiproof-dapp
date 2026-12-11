import { ArrowDown, ArrowUpRight, Cpu, Layers, Lock, QrCode, ShieldCheck } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { PublicShell } from '@/components/layout/PublicShell'
import { Button } from '@/components/ui/button'
import { getGatewayConfig, type PublicGatewayPort } from '@/lib/gateway/public'
import type { VerifyGatewayConfig, VerifyMode } from './useVerifyCertificate'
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

function resolvePublicNetworkLabel(
  config?: Pick<VerifyGatewayConfig, 'chainId'> | null,
): string | undefined {
  if (config) {
    return formatTargetNetworkLabel(config.chainId)
  }
  try {
    return formatTargetNetworkLabel(getGatewayConfig().chainId)
  } catch {
    return undefined
  }
}

const FEATURE_CARDS = [
  {
    icon: Lock,
    title: '100% Hash Lokal di Browser',
    description:
      'File PDF, PNG, atau JPG dihitung langsung lewat Web Crypto API (SHA-256). Dokumen asli tidak pernah meninggalkan perangkat Anda.',
  },
  {
    icon: Layers,
    title: 'Registry Imutabel UUPS Proxy',
    description:
      'Alamat ERC1967Proxy permanen menyimpan catatan hash, issuer, dan alasan pencabutan tanpa server backend atau basis data terpusat.',
  },
  {
    icon: QrCode,
    title: 'QR Instan & Bukti Explorer',
    description:
      'Pindai QR Code untuk membaca status sertifikat secara read-only dan verifikasi transaksi penerbitan langsung di Block Explorer.',
  },
] as const

const REGISTRY_SPECIMEN = `interface ICertificateRegistry {
  enum CertificateStatus {
    NOT_FOUND, VALID, EXPIRED, REVOKED
  }

  function verifyByHash(bytes32 documentHash)
    external view returns (CertificateStatus, Certificate memory);

  function verifyById(uint256 certificateId)
    external view returns (CertificateStatus, Certificate memory);
}`

/**
 * Shared wallet-free Claude-inspired editorial verification view rendered by `/` and `/verify`.
 */
export function PublicVerifyPage({
  search,
  onSearchChange,
  gateway,
  config,
}: PublicVerifyPageProps) {
  const networkLabel = resolvePublicNetworkLabel(config)
  const workbenchRef = useRef<HTMLElement | null>(null)
  const hasAutoScrolledRef = useRef(false)
  const hasInitialId = Boolean(search.id)

  useEffect(() => {
    if (!hasInitialId || hasAutoScrolledRef.current) return
    hasAutoScrolledRef.current = true
    const target = workbenchRef.current
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [hasInitialId])

  return (
    <PublicShell networkLabel={networkLabel} fullBleed>
      {/* 1. Hero 6/6 Editorial Band */}
      <section className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium tracking-[0.06em] text-muted-ink uppercase">
                <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                Zero-Upload Verification
              </span>
              {networkLabel && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-soft px-3 py-1 text-xs font-medium text-muted-ink sm:hidden">
                  <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                  {networkLabel}
                </span>
              )}
            </div>

            <h1 className="font-display text-[36px] leading-[1.05] font-normal tracking-[-0.025em] text-ink sm:text-[52px] lg:text-[64px]">
              Buktikan keaslian sertifikat secara instan.
            </h1>

            <p className="max-w-[50ch] text-base leading-[1.55] text-body">
              Hitung sidik jari kriptografis SHA-256 langsung di browser atau periksa Certificate ID
              di blockchain — tanpa unggah dokumen, tanpa akun, dan tanpa Wallet.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button asChild size="lg">
                <a href="#workbench">
                  <span>Mulai Verifikasi</span>
                  <ArrowDown className="size-4" aria-hidden="true" />
                </a>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#cara-kerja">Pelajari Cara Kerja</a>
              </Button>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-2xl border border-border bg-surface-dark p-6 text-on-dark sm:p-8">
              <div className="flex items-center justify-between gap-3 border-b border-surface-dark-elevated pb-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-coral" aria-hidden="true" />
                  <span className="text-xs font-medium tracking-[0.08em] text-on-dark uppercase">
                    Cryptographic Proof Flow
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs text-dark-accent-teal">
                  <span className="size-2 rounded-full bg-dark-success" aria-hidden="true" />
                  Client-Side SHA-256
                </span>
              </div>

              <div className="mt-5 flex flex-col gap-4">
                <div className="rounded-lg border border-surface-dark-elevated bg-surface-dark-soft p-4">
                  <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.08em] text-on-dark-soft uppercase">
                    <span>LOCAL DIGEST (BYTES32)</span>
                    <span className="inline-flex items-center gap-1 text-coral">
                      <Cpu className="size-3" aria-hidden="true" />
                      Browser WebCrypto
                    </span>
                  </div>
                  <code className="mt-2 block break-all font-mono text-xs leading-relaxed text-on-dark sm:text-[13px]">
                    0x9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
                  </code>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-surface-dark-elevated bg-surface-dark-soft p-3.5">
                    <p className="text-[11px] font-medium tracking-[0.08em] text-on-dark-soft uppercase">
                      CALL TARGET
                    </p>
                    <p className="mt-1 break-all font-mono text-xs text-on-dark">
                      ERC1967Proxy.verifyByHash
                    </p>
                  </div>
                  <div className="rounded-lg border border-surface-dark-elevated bg-surface-dark-soft p-3.5">
                    <p className="text-[11px] font-medium tracking-[0.08em] text-on-dark-soft uppercase">
                      PRIVASI FILE
                    </p>
                    <p className="mt-1 text-xs font-medium text-dark-accent-teal">
                      0 Byte Diunggah ke Server
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Workbench Band (1200px) */}
      <section
        id="workbench"
        ref={workbenchRef}
        className="scroll-mt-20 border-y border-border bg-surface-soft/55 py-16 lg:py-24"
      >
        <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 sm:px-6">
          <div className="flex flex-col gap-3">
            <p className="text-xs font-medium tracking-[0.08em] text-accent uppercase">
              PUBLIC VERIFICATION WORKBENCH
            </p>
            <h2 className="font-display text-[32px] leading-[1.1] font-normal tracking-[-0.02em] text-ink sm:text-[48px]">
              Periksa file atau catatan Certificate ID
            </h2>
            <p className="max-w-[62ch] text-base leading-[1.55] text-body">
              Pilih metode sesuai kebutuhan: unggah file untuk memverifikasi integritas
              byte-demi-byte, atau masukkan Certificate ID untuk membaca status on-chain.
            </p>
          </div>

          <VerificationWorkbench
            initialCertificateId={search.id}
            initialTab={search.tab}
            gateway={gateway}
            config={config}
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
        </div>
      </section>

      {/* 3. 3-Up Feature Cards Band */}
      <section
        id="cara-kerja"
        className="scroll-mt-20 mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24"
      >
        <div className="mb-10 flex flex-col gap-3">
          <p className="text-xs font-medium tracking-[0.08em] text-accent uppercase">CARA KERJA</p>
          <h2 className="font-display text-[32px] leading-[1.1] font-normal tracking-[-0.02em] text-ink sm:text-[48px]">
            Dirancang untuk integritas tanpa perantara
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {FEATURE_CARDS.map((card) => {
            const Icon = card.icon
            return (
              <article
                key={card.title}
                className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-8 transition-colors duration-150 hover:border-primary/45"
              >
                <div className="flex size-10 items-center justify-center rounded-lg border border-border bg-surface-soft text-accent">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-medium leading-[1.4] text-ink">{card.title}</h3>
                <p className="text-sm leading-relaxed text-body">{card.description}</p>
              </article>
            )
          })}
        </div>
      </section>

      {/* 4. Dark Cryptographic Showcase Band */}
      <section
        id="arsitektur"
        className="scroll-mt-20 border-y border-border bg-surface-dark py-16 text-on-dark lg:py-24"
      >
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12">
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-6">
            <p className="text-xs font-medium tracking-[0.08em] text-coral uppercase">
              ARSITEKTUR ON-CHAIN
            </p>
            <h2 className="font-display text-[28px] leading-[1.15] font-normal tracking-[-0.015em] text-on-dark sm:text-[36px]">
              Dua metode pemeriksaan, satu sumber kebenaran Smart Contract
            </h2>
            <p className="text-base leading-[1.55] text-on-dark-soft">
              Verifikasi berbasis <strong className="font-medium text-on-dark">File</strong>{' '}
              membuktikan kecocokan byte dokumen Anda dengan hash SHA-256 on-chain. Verifikasi
              berbasis <strong className="font-medium text-on-dark">Certificate ID / QR</strong>{' '}
              membaca status penerbitan dan pencabutan tercatat secara langsung.
            </p>
            <ul className="flex flex-col gap-2.5 text-sm text-on-dark-soft">
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-dark-success" aria-hidden="true" />
                <span>Prioritas evaluasi: Tidak Ditemukan → Dicabut → Kedaluwarsa → Valid</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="size-1.5 rounded-full bg-coral" aria-hidden="true" />
                <span>Event log terindeks dimuat on-demand tanpa polling berlebih</span>
              </li>
            </ul>
          </div>

          <div className="min-w-0 lg:col-span-6">
            <div className="rounded-xl border border-surface-dark-elevated bg-surface-dark-soft p-6">
              <div className="mb-3 flex items-center justify-between border-b border-surface-dark-elevated pb-3 text-xs text-on-dark-soft">
                <span className="font-mono">ICertificateRegistry.sol</span>
                <span className="text-dark-accent-teal">Solidity ^0.8.28</span>
              </div>
              <pre className="whitespace-pre-wrap break-words font-mono text-[13px] leading-[1.6] text-on-dark sm:text-sm">
                <code>{REGISTRY_SPECIMEN}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Coral Callout Band */}
      <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
        <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-primary p-8 text-on-primary sm:p-12 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-2">
            <h2 className="font-display text-[26px] leading-[1.2] font-normal tracking-[-0.01em] sm:text-[32px]">
              Institusi Anda menerbitkan sertifikat digital?
            </h2>
            <p className="max-w-[54ch] text-sm leading-relaxed text-on-primary/85 sm:text-base">
              Masuk ke Portal Issuer &amp; Super Admin dengan Wallet EIP-6963 untuk mencatat hash
              dokumen, mengunduh QR Code, atau mengelola otorisasi penerbit.
            </p>
          </div>

          <Button
            asChild
            size="lg"
            className="shrink-0 bg-surface-dark text-on-dark hover:bg-surface-dark-elevated"
          >
            <a href="/issuer">
              <span>Buka Portal Issuer</span>
              <ArrowUpRight className="size-4 text-coral" aria-hidden="true" />
            </a>
          </Button>
        </div>
      </section>
    </PublicShell>
  )
}
