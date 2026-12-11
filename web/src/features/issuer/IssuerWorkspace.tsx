import { FilePlus2, History } from 'lucide-react'
import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { PortalGatewayConfig } from '@/components/useResolvedGatewayClients'
import type { Address, PublicGatewayPort, WalletGatewayPort } from '@/lib/gateway'
import type { IssuerTabId } from '@/lib/portalSearch'
import { IssueCertificateForm } from './IssueCertificateForm'
import { IssuerHistoryTable } from './IssuerHistoryTable'

export interface IssuerWorkspaceProps {
  readonly issuerAddress: Address
  readonly activeTab?: IssuerTabId
  readonly onTabChange?: (tab: IssuerTabId) => void
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: PortalGatewayConfig
  readonly baseOrigin?: string
  readonly hideDesktopTabs?: boolean
  readonly className?: string
}

/**
 * Authorized Issuer workspace coordinating certificate issuance and issuer-scoped history
 * with optional URL-controlled tab synchronization.
 */
export function IssuerWorkspace({
  issuerAddress,
  activeTab,
  onTabChange,
  publicGateway,
  walletGateway,
  config,
  baseOrigin,
  hideDesktopTabs = false,
  className,
}: IssuerWorkspaceProps) {
  const [internalTab, setInternalTab] = useState<IssuerTabId>('issue')
  const resolvedTab = activeTab ?? internalTab

  const handleTabChange = (nextTab: IssuerTabId) => {
    if (activeTab === undefined) {
      setInternalTab(nextTab)
    }
    onTabChange?.(nextTab)
  }

  return (
    <Tabs
      value={resolvedTab}
      onValueChange={(value) => handleTabChange(value as IssuerTabId)}
      className={className}
    >
      <TabsList
        aria-label="Menu Portal Issuer"
        className={hideDesktopTabs ? 'lg:hidden' : undefined}
      >
        <TabsTrigger value="issue">
          <FilePlus2 className="size-4" aria-hidden="true" />
          <span>Terbitkan Sertifikat</span>
        </TabsTrigger>
        <TabsTrigger value="history">
          <History className="size-4" aria-hidden="true" />
          <span>Riwayat Saya</span>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="issue" className={hideDesktopTabs ? 'mt-2 lg:mt-0' : 'mt-6'}>
        <IssueCertificateForm
          issuerAddress={issuerAddress}
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={config}
          baseOrigin={baseOrigin}
        />
      </TabsContent>

      <TabsContent value="history" className={hideDesktopTabs ? 'mt-2 lg:mt-0' : 'mt-6'}>
        <IssuerHistoryTable
          issuerAddress={issuerAddress}
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={config}
        />
      </TabsContent>
    </Tabs>
  )
}
