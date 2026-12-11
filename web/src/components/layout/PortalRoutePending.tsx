import { Skeleton } from '@/components/ui/skeleton'

/**
 * Lightweight zero-web3 loading skeleton displayed while lazy portal chunks (`/issuer`, `/admin`)
 * are fetched, preventing layout shift against `PortalShell`.
 */
export function PortalRoutePending() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="h-16 border-b border-border bg-canvas">
        <div className="flex h-full w-full items-center justify-between gap-4 px-4 sm:px-6">
          <Skeleton className="h-8 w-44" />
          <div className="flex items-center gap-3">
            <Skeleton className="hidden h-8 w-32 rounded-full sm:block" />
            <Skeleton className="h-10 w-36 rounded-md" />
          </div>
        </div>
      </header>

      <div className="flex w-full flex-1">
        <aside className="hidden w-72 shrink-0 flex-col gap-4 border-r border-border bg-surface-soft p-5 lg:flex">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="mt-4 h-4 w-24" />
          <Skeleton className="h-11 w-full rounded-md" />
          <Skeleton className="h-11 w-full rounded-md" />
        </aside>

        <main
          aria-label="Memuat portal workspace"
          aria-busy="true"
          className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8"
        >
          <div className="mx-auto w-full max-w-[1120px] rounded-xl border border-border bg-surface/65 p-6 sm:p-8">
            <div className="flex flex-col gap-4">
              <Skeleton className="h-6 w-44 rounded-full" />
              <Skeleton className="h-9 w-2/3" />
              <Skeleton className="h-14 w-full" />
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
