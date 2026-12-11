import { createLazyFileRoute, getRouteApi } from '@tanstack/react-router'
import { useCallback } from 'react'
import type { PortalNavId } from '@/components/layout/PortalShell'
import { PortalWorkspaceFrame } from '@/components/wallet/PortalWorkspaceFrame'
import { IssuerWorkspace } from '@/features/issuer/IssuerWorkspace'
import { GatewayWalletProvider } from '@/lib/gateway'
import { type IssuerTabId, parsePortalHref } from '@/lib/portalSearch'

const issuerRouteApi = getRouteApi('/issuer')

export const Route = createLazyFileRoute('/issuer')({
  component: IssuerLazyRoute,
})

function resolveIssuerNav(tab: IssuerTabId): PortalNavId {
  return tab === 'history' ? 'history' : 'issue'
}

function IssuerLazyRoute() {
  const search = issuerRouteApi.useSearch()
  const navigate = issuerRouteApi.useNavigate()
  const activeTab: IssuerTabId = search.tab === 'history' ? 'history' : 'issue'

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
    (nextTab: IssuerTabId) => {
      void navigate({
        to: '/issuer',
        search: nextTab === 'issue' ? {} : { tab: nextTab },
        replace: true,
        resetScroll: false,
      })
    },
    [navigate],
  )

  return (
    <GatewayWalletProvider>
      <PortalWorkspaceFrame
        requiredRole="issuer"
        activeNav={resolveIssuerNav(activeTab)}
        onPortalNavigate={handlePortalNavigate}
      >
        {({ address }) => (
          <IssuerWorkspace
            issuerAddress={address}
            activeTab={activeTab}
            onTabChange={handleTabChange}
            hideDesktopTabs
          />
        )}
      </PortalWorkspaceFrame>
    </GatewayWalletProvider>
  )
}
