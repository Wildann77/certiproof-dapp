import { createLazyFileRoute, getRouteApi } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { PortalNavId } from '@/components/layout/PortalShell'
import { PortalWorkspaceFrame } from '@/components/wallet/PortalWorkspaceFrame'
import { AdminWorkspace } from '@/features/admin/AdminWorkspace'
import { GatewayWalletProvider, type RoleStatus } from '@/lib/gateway'
import { type AdminTabId, parsePortalHref } from '@/lib/portalSearch'

const adminRouteApi = getRouteApi('/admin')

export const Route = createLazyFileRoute('/admin')({
  component: AdminLazyRoute,
})

function resolveAdminTab(
  requestedTab: AdminTabId | undefined,
  roleStatus: RoleStatus | null,
): AdminTabId {
  if (requestedTab) return requestedTab
  if (roleStatus && !roleStatus.isOwner && roleStatus.isPendingOwner) {
    return 'ownership'
  }
  return 'issuers'
}

function resolveAdminNav(
  requestedTab: AdminTabId | undefined,
  roleStatus: RoleStatus | null,
): PortalNavId {
  const tab = resolveAdminTab(requestedTab, roleStatus)
  if (tab === 'ownership') return 'admin-ownership'
  if (tab === 'audit') return 'admin-audit'
  return 'admin-issuers'
}

function AdminLazyRoute() {
  const search = adminRouteApi.useSearch()
  const navigate = adminRouteApi.useNavigate()

  const handlePortalNavigate = useCallback(
    (href: string) => {
      const target = parsePortalHref(href)
      if (!target) return
      void navigate({
        to: target.to,
        search: target.search,
        resetScroll: false,
      })
    },
    [navigate],
  )

  const handleTabChange = useCallback(
    (nextTab: AdminTabId) => {
      void navigate({
        to: '/admin',
        search: nextTab === 'issuers' ? {} : { tab: nextTab },
        replace: true,
        resetScroll: false,
      })
    },
    [navigate],
  )

  return (
    <GatewayWalletProvider>
      <PortalWorkspaceFrame
        requiredRole="admin"
        activeNav={(roleStatus) => resolveAdminNav(search.tab, roleStatus)}
        onPortalNavigate={handlePortalNavigate}
      >
        {({ roleStatus }) => (
          <AdminWorkspace
            roleStatus={roleStatus}
            activeTab={resolveAdminTab(search.tab, roleStatus)}
            onTabChange={handleTabChange}
            hideDesktopTabs
          />
        )}
      </PortalWorkspaceFrame>
    </GatewayWalletProvider>
  )
}
