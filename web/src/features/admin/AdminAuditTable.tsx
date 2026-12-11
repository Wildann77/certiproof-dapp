import { CertificateHistoryView } from '@/components/CertificateHistoryView'
import type { HistoryGatewayConfig } from '@/components/useCertificateHistory'
import type { PublicGatewayPort, RoleStatus, WalletGatewayPort } from '@/lib/gateway'
import { useAdminAudit } from './useAdminAudit'

export interface AdminAuditTableProps {
  readonly roleStatus: RoleStatus
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: HistoryGatewayConfig
  readonly className?: string
}

/**
 * Super Admin cross-issuer certificate audit workbench allowing active Owners
 * to inspect all certificates and revoke any non-revoked record across issuers.
 */
export function AdminAuditTable({
  roleStatus,
  publicGateway,
  walletGateway,
  config,
  className,
}: AdminAuditTableProps) {
  const {
    config: resolvedConfig,
    items,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAdminAudit({
    publicGateway,
    config,
  })

  return (
    <CertificateHistoryView
      title="Audit Semua Sertifikat"
      description="Pantau seluruh sertifikat yang diterbitkan oleh semua Issuer. Owner kontrak berwenang mencabut sertifikat dari Issuer mana pun jika terjadi pelanggaran atau kesalahan data."
      items={items}
      isLoading={isLoading}
      isFetching={isFetching}
      error={error}
      config={resolvedConfig}
      actorAddress={roleStatus.address}
      walletGateway={walletGateway}
      showIssuerColumn={true}
      canRevoke={roleStatus.isOwner}
      revokeDisabledNotice={
        !roleStatus.isOwner
          ? 'Pencabutan lintas Issuer hanya tersedia untuk Owner aktif. Selesaikan acceptOwnership di tab Transfer Ownership terlebih dahulu.'
          : undefined
      }
      emptyTitle="Belum Ada Sertifikat Terdaftar"
      emptyDescription="Seluruh sertifikat yang diterbitkan oleh Authorized Issuer akan tampil di tabel audit ini."
      onRefresh={refetch}
      testId="admin-audit-table"
      className={className}
    />
  )
}
