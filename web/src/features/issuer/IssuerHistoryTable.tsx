import { CertificateHistoryView } from '@/components/CertificateHistoryView'
import type { HistoryGatewayConfig } from '@/components/useCertificateHistory'
import type { Address, PublicGatewayPort, WalletGatewayPort } from '@/lib/gateway'
import { useIssuerHistory } from './useIssuerHistory'

export interface IssuerHistoryTableProps {
  readonly issuerAddress: Address
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: HistoryGatewayConfig
  readonly className?: string
}

/**
 * Issuer certificate history workbench displaying certificates issued by the connected Issuer,
 * live status filters, responsive desktop table / mobile cards, and permanent revocation dialog.
 */
export function IssuerHistoryTable({
  issuerAddress,
  publicGateway,
  walletGateway,
  config,
  className,
}: IssuerHistoryTableProps) {
  const {
    config: resolvedConfig,
    items,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useIssuerHistory({
    issuerAddress,
    publicGateway,
    config,
  })

  return (
    <CertificateHistoryView
      title="Riwayat Sertifikat Saya"
      description="Daftar sertifikat yang diterbitkan oleh alamat Wallet Anda beserta status on-chain terkini (VALID, EXPIRED, atau REVOKED)."
      items={items}
      isLoading={isLoading}
      isFetching={isFetching}
      error={error}
      config={resolvedConfig}
      actorAddress={issuerAddress}
      walletGateway={walletGateway}
      showIssuerColumn={false}
      canRevoke={true}
      emptyTitle="Belum Ada Sertifikat Diterbitkan"
      emptyDescription="Sertifikat yang Anda terbitkan dengan alamat Wallet ini akan muncul di sini."
      onRefresh={refetch}
      testId="issuer-history-table"
      className={className}
    />
  )
}
