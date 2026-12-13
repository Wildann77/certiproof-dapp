import { ClipboardList, KeyRound, Users } from 'lucide-react'
import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { PublicGatewayPort, RoleStatus, WalletGatewayPort } from '@/lib/gateway'
import { AdminAuditTable } from './AdminAuditTable'
import { ManageIssuersPanel } from './ManageIssuersPanel'
import { OwnershipTransferPanel } from './OwnershipTransferPanel'
import type { AdminGatewayConfig } from './useAdminIssuers'

export type AdminTabId = 'issuers' | 'ownership' | 'audit'

export interface AdminWorkspaceProps {
  readonly roleStatus: RoleStatus
  readonly activeTab?: AdminTabId
  readonly onTabChange?: (tab: AdminTabId) => void
  readonly publicGateway?: PublicGatewayPort
  readonly walletGateway?: WalletGatewayPort
  readonly config?: AdminGatewayConfig
  readonly hideDesktopTabs?: boolean
  readonly className?: string
}

/**
 * Super Admin workspace coordinating Issuer management, 2-step ownership transfer,
 * and cross-issuer certificate audit without cross-feature dependencies.
 */
export function AdminWorkspace({
  roleStatus,
  activeTab,
  onTabChange,
  publicGateway,
  walletGateway,
  config,
  hideDesktopTabs = false,
  className,
}: AdminWorkspaceProps) {
  const isPendingOwnerOnly = !roleStatus.isOwner && roleStatus.isPendingOwner
  const defaultTab: AdminTabId = isPendingOwnerOnly ? 'ownership' : 'issuers'
  const [internalTab, setInternalTab] = useState<AdminTabId>(defaultTab)
  const resolvedTab: AdminTabId = isPendingOwnerOnly ? 'ownership' : (activeTab ?? internalTab)

  const handleTabChange = (nextTab: AdminTabId) => {
    if (isPendingOwnerOnly) return
    if (activeTab === undefined) {
      setInternalTab(nextTab)
    }
    onTabChange?.(nextTab)
  }

  return (
    <Tabs
      value={resolvedTab}
      onValueChange={(value) => handleTabChange(value as AdminTabId)}
      className={className}
    >
      <TabsList aria-label="Menu Super Admin" className={hideDesktopTabs ? 'lg:hidden' : undefined}>
        {isPendingOwnerOnly ? (
          <TabsTrigger value="ownership">
            <KeyRound className="size-4" aria-hidden="true" />
            <span>Terima Ownership</span>
          </TabsTrigger>
        ) : (
          <>
            <TabsTrigger value="issuers">
              <Users className="size-4" aria-hidden="true" />
              <span>Kelola Issuer</span>
            </TabsTrigger>
            <TabsTrigger value="ownership">
              <KeyRound className="size-4" aria-hidden="true" />
              <span>Transfer Ownership</span>
            </TabsTrigger>
            <TabsTrigger value="audit">
              <ClipboardList className="size-4" aria-hidden="true" />
              <span>Audit Semua Sertifikat</span>
            </TabsTrigger>
          </>
        )}
      </TabsList>

      {!isPendingOwnerOnly && (
        <TabsContent value="issuers" className={hideDesktopTabs ? 'mt-2 lg:mt-0' : 'mt-6'}>
          <ManageIssuersPanel
            roleStatus={roleStatus}
            publicGateway={publicGateway}
            walletGateway={walletGateway}
            config={config}
            onOpenOwnershipTab={() => handleTabChange('ownership')}
          />
        </TabsContent>
      )}

      <TabsContent value="ownership" className={hideDesktopTabs ? 'mt-2 lg:mt-0' : 'mt-6'}>
        <OwnershipTransferPanel
          roleStatus={roleStatus}
          publicGateway={publicGateway}
          walletGateway={walletGateway}
          config={config}
        />
      </TabsContent>

      {!isPendingOwnerOnly && (
        <TabsContent value="audit" className={hideDesktopTabs ? 'mt-2 lg:mt-0' : 'mt-6'}>
          <AdminAuditTable
            roleStatus={roleStatus}
            publicGateway={publicGateway}
            walletGateway={walletGateway}
            config={config}
          />
        </TabsContent>
      )}
    </Tabs>
  )
}
