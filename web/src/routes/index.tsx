import { createFileRoute } from '@tanstack/react-router'
import { PublicVerifyPage, validateVerifySearch } from '@/features/verify/PublicVerifyPage'

export const Route = createFileRoute('/')({
  validateSearch: validateVerifySearch,
  component: HomeVerifyRoute,
})

function HomeVerifyRoute() {
  const search = Route.useSearch()
  const navigate = Route.useNavigate()

  return (
    <PublicVerifyPage
      search={search}
      onSearchChange={(updater) => {
        void navigate({ search: updater, replace: true, resetScroll: false })
      }}
    />
  )
}
