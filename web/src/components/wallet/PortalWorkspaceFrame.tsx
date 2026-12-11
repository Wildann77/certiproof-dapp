import type { ReactNode } from 'react'
import { type PortalNavId, PortalShell } from '@/components/layout/PortalShell'
import {
  type PortalRequiredRole,
  type WalletGuardAuthorizedContext,
  WalletGuardView,
} from '@/components/wallet/WalletGuard'
import {
  type GatewayConfig,
  type PublicGatewayPort,
  type RoleStatus,
  useRoleStatus,
} from '@/lib/gateway'

export interface PortalWorkspaceFrameProps {
  readonly requiredRole: PortalRequiredRole
  readonly activeNav: PortalNavId | ((roleStatus: RoleStatus | null) => PortalNavId)
  readonly onPortalNavigate?: (href: string) => void
  readonly gateway?: PublicGatewayPort
  readonly config?: GatewayConfig
  readonly className?: string
  readonly children: ReactNode | ((context: WalletGuardAuthorizedContext) => ReactNode)
}

/**
 * Shared portal frame coordinating a single `useRoleStatus()` session across `PortalShell`
 * (topbar Wallet Pill, Role Badge, Network Pill, sidebar nav) and `WalletGuardView`.
 */
export function PortalWorkspaceFrame({
  requiredRole,
  activeNav,
  onPortalNavigate,
  gateway,
  config,
  className,
  children,
}: PortalWorkspaceFrameProps) {
  const { session, configError, roleStatus, isLoading, error, refetch } = useRoleStatus({
    gateway,
    config,
  })

  const resolvedActiveNav = typeof activeNav === 'function' ? activeNav(roleStatus) : activeNav

  return (
    <PortalShell
      activeNav={resolvedActiveNav}
      isConnected={session.isConnected}
      connectedAddress={session.address}
      activeChainId={session.activeChainId}
      targetChainId={session.targetChainId}
      isOwner={roleStatus?.isOwner ?? false}
      isIssuer={roleStatus?.isIssuer ?? false}
      isPendingOwner={roleStatus?.isPendingOwner ?? false}
      connectors={session.connectors}
      isConnecting={session.isConnecting}
      isSwitchingNetwork={session.isSwitchingNetwork}
      onConnect={(connectorId) => {
        void session.connectWallet(connectorId)
      }}
      onDisconnect={session.disconnectWallet}
      onSwitchNetwork={() => {
        void session.switchToTargetChain()
      }}
      onNavigate={
        onPortalNavigate
          ? (_navId, href) => {
              onPortalNavigate(href)
            }
          : undefined
      }
      className={className}
    >
      <WalletGuardView
        requiredRole={requiredRole}
        session={session}
        roleStatus={roleStatus}
        isLoading={isLoading}
        error={error}
        configError={configError}
        onRetry={() => void refetch()}
        onNavigate={onPortalNavigate}
      >
        {children}
      </WalletGuardView>
    </PortalShell>
  )
}
