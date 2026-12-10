import { QueryClient } from '@tanstack/react-query'
import { createRouter } from '@tanstack/react-router'
import { shouldRetryGatewayQuery } from '@/lib/gateway/errors'
import { routeTree } from './routeTree.gen'

export interface RouterContext {
  readonly queryClient: QueryClient
}

const DEFAULT_STALE_TIME_MS = 30_000
const DEFAULT_GC_TIME_MS = 5 * 60_000

/**
 * Creates the application QueryClient with RPC quota protection and selective retry defaults.
 */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: DEFAULT_STALE_TIME_MS,
        gcTime: DEFAULT_GC_TIME_MS,
        refetchOnWindowFocus: false,
        refetchInterval: false,
        retry: shouldRetryGatewayQuery,
      },
      mutations: {
        retry: false,
      },
    },
  })
}

export function getRouter() {
  const queryClient = createAppQueryClient()

  return createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
  })
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
