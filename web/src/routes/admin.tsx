import { createFileRoute } from '@tanstack/react-router'
import { PortalRoutePending } from '@/components/layout/PortalRoutePending'
import { validateAdminSearch } from '@/lib/portalSearch'

export const Route = createFileRoute('/admin')({
  validateSearch: validateAdminSearch,
  pendingComponent: PortalRoutePending,
})
