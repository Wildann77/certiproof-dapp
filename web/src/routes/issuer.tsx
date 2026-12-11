import { createFileRoute } from '@tanstack/react-router'
import { PortalRoutePending } from '@/components/layout/PortalRoutePending'
import { validateIssuerSearch } from '@/lib/portalSearch'

export const Route = createFileRoute('/issuer')({
  validateSearch: validateIssuerSearch,
  pendingComponent: PortalRoutePending,
})
