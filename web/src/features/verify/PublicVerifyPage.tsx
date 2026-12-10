import { PublicShell } from '@/components/layout/PublicShell'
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

/**
 * Shared wallet-free public verification view rendered by both `/` and `/verify`.
 */
export function PublicVerifyPage({
  search,
  onSearchChange,
  gateway,
  config,
}: PublicVerifyPageProps) {
  const networkLabel = resolvePublicNetworkLabel(config)

  return (
    <PublicShell networkLabel={networkLabel}>
      <section className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-muted-ink uppercase">
              VERIFIKASI SERTIFIKAT TERDESENTRALISASI
            </p>
            {networkLabel && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted-ink sm:hidden">
                <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
                {networkLabel}
              </span>
            )}
          </div>
          <h1 className="font-display text-[28px] leading-[1.12] font-normal tracking-[-0.02em] text-ink sm:text-[40px]">
            Periksa Keaslian Sertifikat Tanpa Akun atau Wallet
          </h1>
          <p className="max-w-[68ch] text-[15px] leading-[1.55] text-body">
            Hitung sidik jari kriptografis SHA-256 langsung di browser atau masukkan Certificate ID
            untuk memeriksa catatan on-chain.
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
      </section>
    </PublicShell>
  )
}
