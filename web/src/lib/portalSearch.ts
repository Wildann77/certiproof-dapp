export type IssuerTabId = 'issue' | 'history'
export type AdminTabId = 'issuers' | 'ownership' | 'audit'

export interface IssuerSearch {
  readonly tab?: IssuerTabId
}

export interface AdminSearch {
  readonly tab?: AdminTabId
}

const ISSUER_TABS: readonly IssuerTabId[] = ['issue', 'history']
const ADMIN_TABS: readonly AdminTabId[] = ['issuers', 'ownership', 'audit']

function parseAllowedTab<T extends string>(rawTab: unknown, allowed: readonly T[]): T | undefined {
  if (typeof rawTab !== 'string') return undefined
  const trimmed = rawTab.trim()
  return allowed.find((candidate) => candidate === trimmed)
}

/** Validates `?tab=` search parameter for `/issuer`. */
export function validateIssuerSearch(search: Record<string, unknown>): IssuerSearch {
  const tab = parseAllowedTab(search.tab, ISSUER_TABS)
  return tab ? { tab } : {}
}

/** Validates `?tab=` search parameter for `/admin`. */
export function validateAdminSearch(search: Record<string, unknown>): AdminSearch {
  const tab = parseAllowedTab(search.tab, ADMIN_TABS)
  return tab ? { tab } : {}
}

export type PortalRouteTarget =
  | { readonly to: '/issuer'; readonly search: IssuerSearch }
  | { readonly to: '/admin'; readonly search: AdminSearch }

/** Parses a portal sidebar/guard href into a typed TanStack Router navigation target. */
export function parsePortalHref(href: string): PortalRouteTarget | null {
  const [pathname, queryString = ''] = href.split('?')
  const params = new URLSearchParams(queryString)
  const rawTab = params.get('tab')

  if (pathname === '/issuer') {
    return {
      to: '/issuer',
      search: validateIssuerSearch(rawTab ? { tab: rawTab } : {}),
    }
  }

  if (pathname === '/admin') {
    return {
      to: '/admin',
      search: validateAdminSearch(rawTab ? { tab: rawTab } : {}),
    }
  }

  return null
}
